// Ce que Qwen retient du travail de Claude et des corrections de l'arbitre : les débriefs
// validés (ses mots, puis la grille, le texte et l'exercice gardés), les textes repris d'anciens matchs et les
// conclusions qu'il a gardées. Le modèle n'est pas réentraîné : on lui remontre à chaque
// demande ce qui ressemble le plus au match.
//
//   GET    /api/enseignements        conclusions gardées, de la plus ancienne à la plus récente
//   POST   /api/enseignements        { texte, theme? }
//   DELETE /api/enseignements/:id    conclusion oubliée
//   POST   /api/exemples             { note, theme, constat, a_travailler } : reprise d'anciens débriefs
import { horodatage } from './dates.js';
import { motsCommuns, racines } from './notes.js';
import { NIVEAUX, estUnTheme } from './regles.js';

const ENSEIGNEMENT_MAX = 400;
const LONGUEUR_NOTE_MAX = 600;
const MOTS_MAX = 900;
const RAISON_MAX = 120;
const DEBRIEFS = { nombre: 3, place: 6000 };
const EXEMPLES = { nombre: 3, place: 900 };
const ENSEIGNEMENTS = 5;

const texteDe = (valeur) => String(valeur ?? '').trim();

// Les souvenirs { mots, texte } les plus proches de `mots`, dans la place donnée ;
// à proximité égale, les plus récents (en fin de liste).
export function choisir(mots, souvenirs, { nombre, place }) {
  const cherchees = racines(mots);
  const classes = souvenirs.map((s, rang) => {
    const siennes = racines(s.mots);
    return { ...s, rang, proximite: motsCommuns(cherchees, siennes) / Math.sqrt(siennes.size || 1) };
  }).sort((a, b) => b.proximite - a.proximite || b.rang - a.rang);
  const choisis = [];
  let reste = place;
  for (const { texte } of classes) {
    if (choisis.length === nombre) break;
    if (texte.length > reste) continue;
    choisis.push(texte);
    reste -= texte.length;
  }
  return choisis;
}

// Ajoute les routes et renvoie `retenir(conclusion)`, `rappeler(mots, matchId)` et `compter()`.
export function routesMemoire(app, db) {
  const enseignements = () => db.prepare('SELECT * FROM enseignements ORDER BY id').all();

  // Renvoie une erreur, ou null.
  function retenir({ theme = null, texte }) {
    const net = texteDe(texte);
    if (!net || net.length > ENSEIGNEMENT_MAX) return `une conclusion de ${ENSEIGNEMENT_MAX} caractères au plus`;
    if (theme !== null && !estUnTheme(theme)) return 'thème inconnu';
    db.prepare('INSERT INTO enseignements (theme, texte, cree_le) VALUES (?, ?, ?) ON CONFLICT (texte) DO UPDATE SET theme = excluded.theme')
      .run(theme, net, horodatage());
    return null;
  }

  // Texte et exercice du débrief écrit par Claude ou Qwen, si l'arbitre l'a validé tel quel :
  // repris ou laissé en attente, il apprendrait une erreur.
  function ecrit(matchId) {
    const reponses = db.prepare("SELECT reponse, propositions FROM echanges_claude WHERE match_id = ? AND etat = 'pret'").all(matchId);
    if (reponses.length !== 1) return {};
    const [{ reponse, propositions }] = reponses;
    const aGarder = JSON.parse(propositions);
    if (aGarder.some((p) => p.etat !== 'garde' && p.etat !== 'ecarte')) return {};
    const exercice = aGarder.find((p) => p.type === 'exercice' && p.etat === 'garde');
    return { reponse, ...(exercice && { exercice: { theme: exercice.theme, texte: exercice.texte } }) };
  }

  // Débriefs validés : les mots de l'arbitre (notes à chaud, anciens constats), puis ce qu'il en a
  // gardé, sous la forme demandée à Qwen.
  function debriefsValides(saufMatch = null) {
    const notes = Map.groupBy(db.prepare('SELECT * FROM notes').all(), (n) => n.match_id);
    return db.prepare(`SELECT m.id, m.bilan, (SELECT group_concat(constat, char(10)) FROM debriefs d WHERE d.match_id = m.id) AS constats
      FROM matchs m WHERE m.id IS NOT ? ORDER BY m.date`).all(saufMatch)
      .map((m) => ({ ...m, grille: notes.get(m.id) ?? [] }))
      .filter((m) => (m.bilan || m.constats) && m.grille.some((n) => n.auteur === 'arbitre'))
      .map((m) => {
        const mots = [m.bilan, m.constats].filter(Boolean).join('\n').slice(0, MOTS_MAX);
        const criteres = m.grille.filter((n) => n.auteur === 'arbitre')
          .map(({ critere, niveau, raison }) => ({ critere, niveau: NIVEAUX[niveau - 1].code, raison: raison.slice(0, RAISON_MAX) }));
        const valide = { criteres, ...(m.grille.every((n) => n.auteur !== 'propose') && ecrit(m.id)) };
        return { mots, texte: `Notes : ${mots.replace(/\n+/g, ' / ')}\nDébrief validé : ${JSON.stringify(valide)}` };
      });
  }

  // Texte ajouté aux consignes de Qwen.
  function rappeler(mots, matchId) {
    const debriefs = choisir(mots, debriefsValides(matchId), DEBRIEFS);
    const exemples = choisir(mots, db.prepare('SELECT * FROM exemples ORDER BY id').all()
      .map((e) => ({ mots: e.note, texte: `« ${e.note.replace(/\n+/g, ' / ')} » veut dire : ${e.constat || e.a_travailler}` })), EXEMPLES);
    const conclusions = enseignements().slice(-ENSEIGNEMENTS).map((e) => `- ${e.texte}`);
    return [
      ['Débriefs déjà validés par cet arbitre. Imite leur façon de noter et d\'écrire, ne reprends aucun fait', debriefs],
      ['Sa façon d\'écrire', exemples],
      ['Ce qu\'il sait déjà de son arbitrage', conclusions],
    ].filter(([, lignes]) => lignes.length > 0).map(([titre, lignes]) => `\n\n${titre} :\n${lignes.join('\n')}`).join('');
  }

  app.get('/api/enseignements', (req, res) => res.json(enseignements()));

  app.post('/api/enseignements', (req, res) => {
    const erreur = retenir({ theme: req.body?.theme ?? null, texte: req.body?.texte });
    if (erreur) return res.status(400).json({ erreur });
    res.status(201).json(enseignements());
  });

  app.delete('/api/enseignements/:id', (req, res) => {
    db.prepare('DELETE FROM enseignements WHERE id = ?').run(Number(req.params.id));
    res.json(enseignements());
  });

  app.post('/api/exemples', (req, res) => {
    const e = Object.fromEntries(['note', 'theme', 'constat', 'a_travailler'].map((cle) => [cle, texteDe(req.body?.[cle])]));
    if (!estUnTheme(e.theme) || !e.note || e.note.length > LONGUEUR_NOTE_MAX || (!e.constat && !e.a_travailler)) {
      return res.status(400).json({ erreur: 'exemple incomplet' });
    }
    db.prepare(`INSERT INTO exemples (note, theme, constat, a_travailler, corrige, cree_le) VALUES (:note, :theme, :constat, :a_travailler, 1, :cree_le)
      ON CONFLICT (note, theme) DO UPDATE SET constat = :constat, a_travailler = :a_travailler`).run({ ...e, cree_le: horodatage() });
    res.status(201).json(e);
  });

  return { retenir, rappeler, compter: () => debriefsValides().length };
}
