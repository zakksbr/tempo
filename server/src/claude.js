// Ce qui vient d'une discussion avec Claude, dans Tempo ou par le connecteur mcp/, une fois validé par l'arbitre.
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

// Ajoute les routes et renvoie `enseignements()` et `garder(proposition, matchId)`.
export function routesClaude(app, db, { debriefs, exemples }) {
  const lireMatch = db.prepare('SELECT * FROM matchs WHERE id = ?');
  const enseignements = () => db.prepare('SELECT * FROM enseignements ORDER BY id').all();

  // Qwen garde les mots de l'arbitre et le texte validé, comme exemple.
  function ajouterAuDebrief(matchId, { theme, constat, a_travailler, mots }) {
    const debrief = debriefs.completer(matchId, theme, { constat, a_travailler });
    if (!debrief) return { erreur: PLEIN };
    exemples.retenir({ note: texteDe(mots), theme, constat, a_travailler, corrige: true });
    return { debrief: { theme, ...debrief } };
  }

  const retenir = ({ theme, texte }) => db.prepare('INSERT INTO enseignements (theme, texte, cree_le) VALUES (?, ?, ?) ON CONFLICT (texte) DO UPDATE SET theme = excluded.theme')
    .run(theme, texte, horodatage());

  // Proposition acceptée dans une discussion de Tempo -> ce qui a changé, ou { erreur }.
  function garder(p, matchId) {
    if (p.type === 'debrief') return ajouterAuDebrief(matchId, p);
    if (p.type === 'critere') return debriefs.noter(matchId, p.critere, { niveau: p.niveau, auteur: 'arbitre', raison: p.raison.slice(0, 500) });
    if (p.type === 'exercice') return { conseil: debriefs.ajouterConseil({ theme: p.theme, type: 'exercice', texte: p.texte.slice(0, 1000), fait: 0 }) };
    if (p.texte.length > ENSEIGNEMENT_MAX) return { erreur: 'cette conclusion est trop longue' };
    retenir(p);
    return { retenu: p.texte };
  }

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
    const { erreur, debrief } = ajouterAuDebrief(m.id, { theme, mots, ...ajout });
    if (erreur) return res.status(400).json({ erreur });
    res.json(debrief);
  });

  app.get('/api/enseignements', (req, res) => res.json(enseignements()));

  app.post('/api/enseignements', (req, res) => {
    const texte = texteDe(req.body?.texte);
    const theme = req.body?.theme ?? null;
    if (!texte || texte.length > ENSEIGNEMENT_MAX) return res.status(400).json({ erreur: `une conclusion de ${ENSEIGNEMENT_MAX} caractères au plus` });
    if (theme !== null && !estUnTheme(theme)) return res.status(400).json({ erreur: 'thème inconnu' });
    retenir({ theme, texte });
    res.status(201).json(enseignements());
  });

  app.delete('/api/enseignements/:id', (req, res) => {
    db.prepare('DELETE FROM enseignements WHERE id = ?').run(Number(req.params.id));
    res.json(enseignements());
  });

  return { enseignements, garder };
}
