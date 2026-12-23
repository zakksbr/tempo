// Débriefs : pour chaque match, une note par critère de la grille JAD, et les constats par thème
// repris d'anciens débriefs. Pour chaque thème, ce qui vaut pour tous les matchs (conseils, exercices, constats hors match).
//
//   GET    /api/debriefs                    débriefs, notes, niveau actuel de chaque critère et conseils
//   PUT    /api/matchs/:id/debrief/:theme   débrief d'un thème sur un match (vide : effacé)
//   PUT    /api/matchs/:id/notes/:critere   note de la grille JAD ({ niveau: null } : effacée)
//   POST   /api/matchs/:id/ajouts           { bilan } : texte ajouté aux notes à chaud (connecteur Claude)
//   POST   /api/conseils                    ajout
//   PUT    /api/conseils/:id                texte modifié, exercice coché
//   DELETE /api/conseils/:id                suppression
import { AUTEURS, estUnCritere, estUnTheme, validerConseil, validerDebrief, validerNote } from './regles.js';
import { horodatage } from './dates.js';
import { ajouterTexte } from './notes.js';
import { situer } from './tendances.js';

export const notesDuMatch = (db, id) => db.prepare('SELECT critere, niveau, auteur, raison FROM notes WHERE match_id = ?').all(id);

export function debriefsDuMatch(db, id) {
  return db.prepare('SELECT theme, constat, a_travailler FROM debriefs WHERE match_id = ?').all(id);
}

const BILAN_MAX = 5000;

// Ajoute les routes et renvoie de quoi garder ce que Claude ou Qwen propose : les
// `notesDe` un match, `noter` un critère, `confirmer` les notes d'un match, `ajouterConseil`.
export function routesDebriefs(app, db) {
  // Un débrief vide est effacé.
  function enregistrer(id, theme, debrief) {
    if (!debrief.constat && !debrief.a_travailler) {
      db.prepare('DELETE FROM debriefs WHERE match_id = ? AND theme = ?').run(id, theme);
      return;
    }
    db.prepare(`INSERT INTO debriefs (match_id, theme, constat, a_travailler, modifie_le)
      VALUES (:id, :theme, :constat, :a_travailler, :modifie_le)
      ON CONFLICT (match_id, theme) DO UPDATE SET constat = :constat,
        a_travailler = :a_travailler, modifie_le = :modifie_le`)
      .run({ id, theme, ...debrief, modifie_le: horodatage() });
  }

  const notesDe = (id) => notesDuMatch(db, id);

  // Renvoie { note }, null si elle est effacée, ou { erreur } si une note plus sûre est en place.
  function noter(id, critere, note) {
    const actuelle = db.prepare('SELECT auteur FROM notes WHERE match_id = ? AND critere = ?').get(id, critere);
    if (actuelle && AUTEURS.indexOf(note.auteur) < AUTEURS.indexOf(actuelle.auteur)) {
      return { erreur: `note déjà donnée par l'${actuelle.auteur}` };
    }
    if (note.niveau == null) {
      db.prepare('DELETE FROM notes WHERE match_id = ? AND critere = ?').run(id, critere);
      return { note: null };
    }
    db.prepare(`INSERT INTO notes (match_id, critere, niveau, auteur, raison, modifie_le)
      VALUES (:id, :critere, :niveau, :auteur, :raison, :modifie_le)
      ON CONFLICT (match_id, critere) DO UPDATE SET niveau = :niveau, auteur = :auteur, raison = :raison, modifie_le = :modifie_le`)
      .run({ id, critere, ...note, modifie_le: horodatage() });
    return { note: { critere, ...note } };
  }

  // Les notes proposées deviennent celles de l'arbitre.
  function confirmer(id) {
    db.prepare("UPDATE notes SET auteur = 'arbitre', modifie_le = ? WHERE match_id = ? AND auteur = 'propose'").run(horodatage(), id);
    return notesDe(id);
  }

  const matchExiste = db.prepare('SELECT 1 FROM matchs WHERE id = ?');
  const lireConseil = db.prepare('SELECT * FROM conseils WHERE id = ?');
  const versApi = (c) => ({ ...c, fait: c.fait === 1 });

  // Un conseil déjà noté n'est pas ajouté une deuxième fois.
  function ajouterConseil(conseil) {
    const deja = db.prepare('SELECT * FROM conseils WHERE theme = ? AND type = ? AND texte = ?').get(conseil.theme, conseil.type, conseil.texte);
    if (deja) return versApi(deja);
    const r = db.prepare('INSERT INTO conseils (theme, type, texte, fait, cree_le) VALUES (:theme, :type, :texte, :fait, :cree_le)')
      .run({ ...conseil, cree_le: horodatage() });
    return versApi(lireConseil.get(Number(r.lastInsertRowid)));
  }

  app.get('/api/debriefs', (req, res) => {
    const notes = db.prepare('SELECT match_id, critere, niveau, auteur, raison FROM notes').all();
    res.json({
      debriefs: db.prepare('SELECT match_id, theme, constat, a_travailler FROM debriefs').all(),
      notes,
      niveaux: situer(db.prepare('SELECT id, date FROM matchs ORDER BY date').all(), notes),
      conseils: db.prepare('SELECT * FROM conseils ORDER BY id').all().map(versApi),
    });
  });

  app.put('/api/matchs/:id/debrief/:theme', (req, res) => {
    const id = Number(req.params.id);
    const { theme } = req.params;
    if (!matchExiste.get(id)) return res.status(404).json({ erreur: 'match introuvable' });
    if (!estUnTheme(theme)) return res.status(404).json({ erreur: 'thème inconnu' });
    const debrief = validerDebrief(req.body);
    enregistrer(id, theme, debrief);
    res.json({ theme, ...debrief });
  });

  app.put('/api/matchs/:id/notes/:critere', (req, res) => {
    const id = Number(req.params.id);
    const { critere } = req.params;
    if (!matchExiste.get(id)) return res.status(404).json({ erreur: 'match introuvable' });
    if (!estUnCritere(critere)) return res.status(404).json({ erreur: 'critère inconnu' });
    const effacer = req.body?.niveau == null;
    const { note, erreurs } = effacer ? { note: { niveau: null, auteur: req.body?.auteur ?? 'arbitre' } } : validerNote(req.body);
    if (erreurs) return res.status(400).json({ erreurs });
    const garde = noter(id, critere, note);
    if (garde.erreur) return res.status(409).json({ erreur: garde.erreur });
    res.json(garde.note);
  });

  app.post('/api/matchs/:id/ajouts', (req, res) => {
    const m = db.prepare('SELECT id, bilan FROM matchs WHERE id = ?').get(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    const ajout = String(req.body?.bilan ?? '').trim();
    const bilan = ajouterTexte(m.bilan, ajout);
    if (!ajout || bilan.length > BILAN_MAX) return res.status(400).json({ erreur: ajout ? 'il n\'y a plus la place dans ces notes' : 'texte vide' });
    db.prepare('UPDATE matchs SET bilan = ?, modifie_le = ? WHERE id = ?').run(bilan, horodatage(), m.id);
    res.json({ bilan });
  });

  app.post('/api/conseils', (req, res) => {
    const { conseil, erreurs } = validerConseil(req.body);
    if (erreurs) return res.status(400).json({ erreurs });
    res.status(201).json(ajouterConseil(conseil));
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

  return { notesDe, noter, confirmer, ajouterConseil };
}
