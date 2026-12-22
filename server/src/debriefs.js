// Débriefs : pour chaque match, un constat et un point à travailler par thème ;
// et pour chaque thème, ce qui vaut pour tous les matchs (conseils, exercices, constats hors match).
//
//   GET    /api/debriefs                    tous les débriefs et tous les conseils
//   PUT    /api/matchs/:id/debrief/:theme   débrief d'un thème sur un match (vide : effacé)
//   POST   /api/conseils                    ajout
//   PUT    /api/conseils/:id                texte modifié, exercice coché
//   DELETE /api/conseils/:id                suppression
import { estUnTheme, validerConseil, validerDebrief } from './regles.js';
import { horodatage } from './dates.js';

export function debriefsDuMatch(db, id) {
  return db.prepare('SELECT theme, evaluation, constat, a_travailler FROM debriefs WHERE match_id = ?').all(id);
}

// Ajoute les routes et renvoie `enregistrer(matchId, theme, debrief)`, utile à la relecture des brouillons.
export function routesDebriefs(app, db) {
  // Un débrief vide est effacé.
  function enregistrer(id, theme, debrief) {
    if (debrief.evaluation == null && !debrief.constat && !debrief.a_travailler) {
      db.prepare('DELETE FROM debriefs WHERE match_id = ? AND theme = ?').run(id, theme);
      return;
    }
    db.prepare(`INSERT INTO debriefs (match_id, theme, evaluation, constat, a_travailler, modifie_le)
      VALUES (:id, :theme, :evaluation, :constat, :a_travailler, :modifie_le)
      ON CONFLICT (match_id, theme) DO UPDATE SET evaluation = :evaluation, constat = :constat,
        a_travailler = :a_travailler, modifie_le = :modifie_le`)
      .run({ id, theme, ...debrief, modifie_le: horodatage() });
  }

  const matchExiste = db.prepare('SELECT 1 FROM matchs WHERE id = ?');
  const lireConseil = db.prepare('SELECT * FROM conseils WHERE id = ?');
  const versApi = (c) => ({ ...c, fait: c.fait === 1 });

  app.get('/api/debriefs', (req, res) => {
    res.json({
      debriefs: db.prepare('SELECT match_id, theme, evaluation, constat, a_travailler FROM debriefs').all(),
      conseils: db.prepare('SELECT * FROM conseils ORDER BY id').all().map(versApi),
    });
  });

  app.put('/api/matchs/:id/debrief/:theme', (req, res) => {
    const id = Number(req.params.id);
    const { theme } = req.params;
    if (!matchExiste.get(id)) return res.status(404).json({ erreur: 'match introuvable' });
    if (!estUnTheme(theme)) return res.status(404).json({ erreur: 'thème inconnu' });
    const { debrief, erreurs } = validerDebrief(req.body);
    if (erreurs) return res.status(400).json({ erreurs });
    enregistrer(id, theme, debrief);
    res.json({ theme, ...debrief });
  });

  app.post('/api/conseils', (req, res) => {
    const { conseil, erreurs } = validerConseil(req.body);
    if (erreurs) return res.status(400).json({ erreurs });
    const r = db.prepare('INSERT INTO conseils (theme, type, texte, fait, cree_le) VALUES (:theme, :type, :texte, :fait, :cree_le)')
      .run({ ...conseil, cree_le: horodatage() });
    res.status(201).json(versApi(lireConseil.get(Number(r.lastInsertRowid))));
  });

  app.put('/api/conseils/:id', (req, res) => {
    const id = Number(req.params.id);
    const actuel = lireConseil.get(id);
    if (!actuel) return res.status(404).json({ erreur: 'conseil introuvable' });
    const { conseil, erreurs } = validerConseil({ ...actuel, ...req.body });
    if (erreurs) return res.status(400).json({ erreurs });
    db.prepare('UPDATE conseils SET theme = :theme, type = :type, texte = :texte, fait = :fait WHERE id = :id').run({ ...conseil, id });
    res.json(versApi(lireConseil.get(id)));
  });

  app.delete('/api/conseils/:id', (req, res) => {
    db.prepare('DELETE FROM conseils WHERE id = ?').run(Number(req.params.id));
    res.status(204).end();
  });

  return enregistrer;
}
