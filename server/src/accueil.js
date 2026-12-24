// Accueil : le prochain match, la fiche d'arbitre du jour et les échéances de la saison.
//
//   GET    /api/accueil          { nom, match, fiche, echeances } ; ?fiche=12 pour une autre fiche
//   POST   /api/echeances        { date, titre }
//   PUT    /api/echeances/:id    { date, titre }
//   DELETE /api/echeances/:id
import { aujourdhui } from './dates.js';

const JOUR_MS = 24 * 3600 * 1000;
const TITRE_MAX = 120;

// { date, titre } si la saisie est bonne, sinon null.
function validerEcheance(corps) {
  const [date, titre] = [corps?.date, corps?.titre].map((v) => (typeof v === 'string' ? v.trim() : ''));
  const jour = new Date(`${date}T00:00:00Z`);
  const existe = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(jour.getTime()) && jour.toISOString().startsWith(date);
  return existe && titre && titre.length <= TITRE_MAX ? { date, titre } : null;
}

export function routesAccueil(app, db, { versApi }) {
  function prochainMatch() {
    const m = db.prepare(`SELECT * FROM matchs m WHERE substr(date, 1, 10) >= ?
      AND NOT EXISTS (SELECT 1 FROM comptes_rendus c WHERE c.match_id = m.id) ORDER BY date LIMIT 1`).get(aujourdhui());
    return m ? versApi(m) : null;
  }

  // Une fiche par jour, dans l'ordre, puis on recommence. `numero` commence à 1.
  function ficheDuJour(demandee) {
    const fiches = db.prepare("SELECT id, titre, texte FROM fiches WHERE rubrique = 'conseil' ORDER BY ordre, id").all();
    if (fiches.length === 0) return null;
    const jours = Math.floor(Date.parse(aujourdhui()) / JOUR_MS);
    const rang = Number.isInteger(demandee) ? demandee - 1 : jours;
    const i = ((rang % fiches.length) + fiches.length) % fiches.length;
    return { ...fiches[i], numero: i + 1, total: fiches.length };
  }

  const aVenir = () => db.prepare('SELECT * FROM echeances WHERE date >= ? ORDER BY date, id').all(aujourdhui());

  app.get('/api/accueil', (req, res) => res.json({
    nom: db.prepare('SELECT nom FROM compte').get()?.nom ?? '',
    match: prochainMatch(),
    fiche: ficheDuJour(req.query.fiche === undefined ? undefined : Number(req.query.fiche)),
    echeances: aVenir(),
  }));

  app.post('/api/echeances', (req, res) => {
    const e = validerEcheance(req.body);
    if (!e) return res.status(400).json({ erreur: 'il faut une date et un titre' });
    db.prepare('INSERT OR IGNORE INTO echeances (date, titre) VALUES (?, ?)').run(e.date, e.titre);
    res.status(201).json(aVenir());
  });

  app.put('/api/echeances/:id', (req, res) => {
    const e = validerEcheance(req.body);
    if (!e) return res.status(400).json({ erreur: 'il faut une date et un titre' });
    const { changes } = db.prepare('UPDATE OR REPLACE echeances SET date = ?, titre = ? WHERE id = ?').run(e.date, e.titre, Number(req.params.id));
    if (changes === 0) return res.status(404).json({ erreur: 'échéance introuvable' });
    res.json(aVenir());
  });

  app.delete('/api/echeances/:id', (req, res) => {
    db.prepare('DELETE FROM echeances WHERE id = ?').run(Number(req.params.id));
    res.json(aVenir());
  });
}
