// Accès à Tempo : un seul compte par serveur, et une démonstration ouverte à tous, sur des
// données inventées qui restent en mémoire.
//
//   GET    /api/compte       { installe, connecte, demo, nom }
//   POST   /api/compte       { nom, motDePasse } : premier lancement, un seul compte
//   POST   /api/connexion    { motDePasse } ou { demo: true } ; répond { jeton }
//   DELETE /api/connexion    déconnexion
//
// Le navigateur garde le jeton dans un cookie que la page ne peut pas lire ; l'appli iPhone, le
// connecteur Claude et les scripts l'envoient dans « Authorization: Bearer ».
// Mot de passe oublié : node src/oublier.js, sur le serveur.
import express from 'express';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { horodatage } from './dates.js';
import { repondreErreur } from './erreurs.js';
import { texteDe } from './notes.js';

const COOKIE = 'tempo';
const JETON_DEMO = 'demo';
const DUREE_COOKIE_S = 365 * 24 * 3600;
const MOT_DE_PASSE_MIN = 10;
const MOT_DE_PASSE_MAX = 200;
const NOM_MAX = 40;
const ESSAIS_MAX = 5;
const ATTENTE_MS = 60_000; // doublée à chaque nouvelle série d'essais ratés
const ATTENTE_MAX_MS = 3_600_000;

// La montre ne peut pas se connecter : elle garde ses deux adresses, protégées par Tailscale seul.
const SANS_CONNEXION = new Set(['GET /montre/matchs', 'POST /montre/comptes-rendus']);

const deriver = promisify(scrypt);
const chiffrer = async (motDePasse, sel) => (await deriver(motDePasse, sel, 64)).toString('hex');
const empreinteDe = (jeton) => createHash('sha256').update(jeton).digest('hex');
const pareils = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

function jetonDe(req) {
  const porteur = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  return porteur ?? req.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1] ?? null;
}

function poserCookie(req, res, jeton) {
  const chiffre = req.secure || req.get('x-forwarded-proto') === 'https';
  const duree = jeton ? DUREE_COOKIE_S : 0;
  res.set('Set-Cookie', `${COOKIE}=${jeton}; Path=/; Max-Age=${duree}; HttpOnly; SameSite=Strict${chiffre ? '; Secure' : ''}`);
}

// Enveloppe `tempo` (voir app.js). `creerDemo` : fabrique l'application de démonstration.
// `jetonInterne` : accès du serveur à lui-même.
export function proteger(tempo, db, { creerDemo, jetonInterne = null } = {}) {
  const app = express();
  const json = express.json({ limit: '10kb' });
  const compte = () => db.prepare('SELECT * FROM compte').get();
  const session = db.prepare('SELECT 1 FROM sessions WHERE empreinte = ?');
  let demo = null;
  let essais = { ratees: 0, series: 0, jusqua: 0 };

  function acces(req) {
    const jeton = jetonDe(req);
    if (!jeton) return null;
    if (jeton === JETON_DEMO) return creerDemo ? 'demo' : null;
    if (jetonInterne && pareils(jeton, jetonInterne)) return 'connecte';
    return session.get(empreinteDe(jeton)) ? 'connecte' : null;
  }

  function ouvrirSession(req, res, statut) {
    const jeton = randomBytes(32).toString('hex');
    db.prepare('INSERT INTO sessions (empreinte, cree_le) VALUES (?, ?)').run(empreinteDe(jeton), horodatage());
    poserCookie(req, res, jeton);
    res.status(statut).json({ jeton });
  }

  app.get('/api/compte', (req, res) => {
    const statut = acces(req);
    const c = compte();
    const nom = statut === 'connecte' ? c?.nom : null;
    res.set('Cache-Control', 'no-store').json({ installe: c != null, connecte: statut != null, demo: statut === 'demo', nom: nom ?? null });
  });

  app.post('/api/compte', json, async (req, res) => {
    const nom = texteDe(req.body?.nom);
    const { motDePasse } = req.body ?? {};
    if (!nom || nom.length > NOM_MAX) return res.status(400).json({ erreur: 'il manque votre prénom' });
    if (typeof motDePasse !== 'string' || motDePasse.length < MOT_DE_PASSE_MIN || motDePasse.length > MOT_DE_PASSE_MAX) {
      return res.status(400).json({ erreur: `le mot de passe doit faire au moins ${MOT_DE_PASSE_MIN} caractères` });
    }
    const sel = randomBytes(16).toString('hex');
    const { changes } = db.prepare('INSERT OR IGNORE INTO compte (id, nom, sel, empreinte) VALUES (1, ?, ?, ?)').run(nom, sel, await chiffrer(motDePasse, sel));
    if (changes === 0) return res.status(409).json({ erreur: 'ce serveur a déjà un compte' });
    ouvrirSession(req, res, 201);
  });

  app.post('/api/connexion', json, async (req, res) => {
    if (req.body?.demo === true && creerDemo) {
      demo = creerDemo(); // neuve à chaque entrée
      poserCookie(req, res, JETON_DEMO);
      return res.json({ jeton: JETON_DEMO });
    }
    if (Date.now() < essais.jusqua) {
      const minutes = Math.ceil((essais.jusqua - Date.now()) / 60_000);
      return res.status(429).json({ erreur: `trop d'essais, attendez ${minutes} min` });
    }
    const { motDePasse } = req.body ?? {};
    // l'essai est compté avant le calcul : plusieurs à la fois ne passent pas sous la limite
    const ratees = essais.ratees + 1;
    essais = ratees < ESSAIS_MAX ? { ...essais, ratees }
      : { ratees: 0, series: essais.series + 1, jusqua: Date.now() + Math.min(ATTENTE_MS * 2 ** essais.series, ATTENTE_MAX_MS) };
    const c = compte();
    const juste = c && typeof motDePasse === 'string' && motDePasse.length <= MOT_DE_PASSE_MAX && pareils(await chiffrer(motDePasse, c.sel), c.empreinte);
    if (!juste) return res.status(401).json({ erreur: 'mot de passe incorrect' });
    essais = { ratees: 0, series: 0, jusqua: 0 };
    ouvrirSession(req, res, 200);
  });

  app.delete('/api/connexion', (req, res) => {
    const jeton = jetonDe(req);
    if (jeton) db.prepare('DELETE FROM sessions WHERE empreinte = ?').run(empreinteDe(jeton));
    poserCookie(req, res, '');
    res.status(204).end();
  });

  // Tout le reste de l'API demande un accès. Ici, req.path ne contient plus « /api ».
  app.use('/api', (req, res, next) => {
    if (SANS_CONNEXION.has(`${req.method} ${req.path}`)) return next();
    const statut = acces(req);
    if (!statut) return res.status(401).json({ erreur: 'connexion requise' });
    req.enDemo = statut === 'demo';
    next();
  });

  app.use((req, res, next) => {
    if (!req.enDemo) return tempo(req, res, next);
    demo ??= creerDemo();
    demo(req, res, next);
  });

  app.use(repondreErreur);

  return app;
}
