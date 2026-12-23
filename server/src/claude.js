// Ce qui vient d'une discussion avec Claude (connecteur mcp/), validé par l'arbitre avant l'envoi.
// Tout s'ajoute à ce qu'il a écrit, rien n'est remplacé. Qwen s'en nourrit : les textes gardés
// lui servent d'exemples, les enseignements de matière pour le point sur la saison.
//
//   POST   /api/matchs/:id/ajouts      { bilan } ou { theme, constat, a_travailler, mots? }
//                                      mots : les mots de l'arbitre dont vient le texte
//   GET    /api/enseignements          conclusions retenues, de la plus ancienne à la plus récente
//   POST   /api/enseignements          { texte, theme? }
//   DELETE /api/enseignements/:id      conclusion oubliée
import { horodatage } from './dates.js';
import { ajouterTexte } from './notes.js';
import { estUnTheme, validerDebrief } from './regles.js';

const BILAN_MAX = 5000;
const ENSEIGNEMENT_MAX = 400;
const PLEIN = 'il n\'y a plus la place dans ce texte';

const texteDe = (valeur) => String(valeur ?? '').trim();

// Ajoute les routes et renvoie `enseignements()`.
export function routesClaude(app, db, { completerDebrief, exemples }) {
  const lireMatch = db.prepare('SELECT * FROM matchs WHERE id = ?');
  const enseignements = () => db.prepare('SELECT * FROM enseignements ORDER BY id').all();

  app.post('/api/matchs/:id/ajouts', (req, res) => {
    const m = lireMatch.get(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    if (req.body?.bilan !== undefined) {
      const bilan = ajouterTexte(m.bilan, texteDe(req.body.bilan));
      if (bilan.length > BILAN_MAX) return res.status(400).json({ erreur: PLEIN });
      db.prepare('UPDATE matchs SET bilan = ?, modifie_le = ? WHERE id = ?').run(bilan, horodatage(), m.id);
      return res.json({ bilan });
    }
    const { theme, mots } = req.body ?? {};
    const ajout = validerDebrief(req.body);
    if (!estUnTheme(theme)) return res.status(400).json({ erreur: 'thème inconnu' });
    if (!ajout.constat && !ajout.a_travailler) return res.status(400).json({ erreur: 'texte vide' });
    const debrief = completerDebrief(m.id, theme, ajout);
    if (!debrief) return res.status(400).json({ erreur: PLEIN });
    exemples.retenir({ note: texteDe(mots), theme, ...ajout, corrige: true });
    res.json({ theme, ...debrief });
  });

  app.get('/api/enseignements', (req, res) => res.json(enseignements()));

  app.post('/api/enseignements', (req, res) => {
    const texte = texteDe(req.body?.texte);
    const theme = req.body?.theme ?? null;
    if (!texte || texte.length > ENSEIGNEMENT_MAX) return res.status(400).json({ erreur: `une conclusion de ${ENSEIGNEMENT_MAX} caractères au plus` });
    if (theme !== null && !estUnTheme(theme)) return res.status(400).json({ erreur: 'thème inconnu' });
    db.prepare('INSERT INTO enseignements (theme, texte, cree_le) VALUES (?, ?, ?) ON CONFLICT (texte) DO UPDATE SET theme = excluded.theme')
      .run(theme, texte, horodatage());
    res.status(201).json(enseignements());
  });

  app.delete('/api/enseignements/:id', (req, res) => {
    db.prepare('DELETE FROM enseignements WHERE id = ?').run(Number(req.params.id));
    res.json(enseignements());
  });

  return enseignements;
}
