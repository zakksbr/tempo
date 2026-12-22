// Brouillons rédigés par Qwen, l'un après l'autre et en arrière-plan.
//
//   GET    /api/redacteur                 { modele }, ou null si Qwen n'est pas branché
//   GET    /api/matchs/:id/redactions     brouillons du match, prêts ou en cours
//   POST   /api/matchs/:id/redactions     { type: 'debrief' } ou { type: 'rapport', evenement?, faits }
//   PUT    /api/redactions/:id            { texte } : rapport retouché ; { retirer } : thème relu
//   POST   /api/redactions/:id/relancer   nouvel essai, avec la même demande
//   DELETE /api/redactions/:id            brouillon effacé, rédaction en cours arrêtée
//
// Rien n'est ajouté au débrief ici : c'est le dashboard qui enregistre un thème relu.
import { decrire, demandeDebrief, demandeRapport, lireDebrief, lireRapport } from './consignes.js';
import { horodatage } from './dates.js';

const LECTURES = { debrief: lireDebrief, rapport: lireRapport };
const FAITS_MAX = 5000;

export function routesRedactions(app, db, { redacteur, lireMatch, detailDe, physiqueDe }) {
  const lire = db.prepare('SELECT * FROM redactions WHERE id = ?');
  const noter = db.prepare('UPDATE redactions SET etat = :etat, resultat = :resultat, erreur = :erreur, fini_le = :fini_le WHERE id = :id');
  const versApi = ({ demande, resultat, ...r }) => ({ ...r, titre: JSON.parse(demande).titre, resultat: JSON.parse(resultat) });

  // ---- File d'attente : le serveur n'a pas la puissance d'en mener deux de front ----

  let enCours = null; // { id, arret }

  async function rediger(ligne) {
    const { consignes, texte, format } = JSON.parse(ligne.demande);
    const arret = new AbortController();
    enCours = { id: ligne.id, arret };
    db.prepare("UPDATE redactions SET etat = 'en_cours', debut_le = ? WHERE id = ?").run(horodatage(), ligne.id);
    try {
      const reponse = await redacteur.demander({ consignes, texte, format, signal: arret.signal });
      const resultat = LECTURES[ligne.type](reponse, texte);
      noter.run({ id: ligne.id, etat: 'pret', resultat: JSON.stringify(resultat), erreur: null, fini_le: horodatage() });
    } catch (e) {
      if (!arret.signal.aborted) console.error('Rédaction', ligne.id, e.cause ?? e);
      noter.run({ id: ligne.id, etat: 'echec', resultat: 'null', erreur: e.message, fini_le: horodatage() });
    }
    enCours = null;
  }

  async function viderLaFile() {
    if (enCours) return;
    const suivante = db.prepare("SELECT * FROM redactions WHERE etat = 'attente' ORDER BY id LIMIT 1").get();
    if (!suivante) return;
    await rediger(suivante);
    await viderLaFile();
  }

  if (redacteur) {
    // rédaction coupée par un redémarrage du serveur : reprise
    db.exec("UPDATE redactions SET etat = 'attente' WHERE etat = 'en_cours'");
    viderLaFile();
  }

  // ---- Demandes ----

  function preparer(m, corps) {
    const { score, compteRendu } = detailDe(m);
    const timeline = compteRendu?.timeline ?? [];
    if (corps?.type === 'debrief') {
      if (!m.bilan) return { erreur: 'écrivez d\'abord vos notes à chaud' };
      return { titre: 'Débrief', ...demandeDebrief({ match: m, score, timeline, physique: physiqueDe(m.id) }) };
    }
    if (corps?.type === 'rapport') {
      const faits = String(corps.faits ?? '').trim().slice(0, FAITS_MAX);
      if (!faits) return { erreur: 'écrivez d\'abord ce qui s\'est passé' };
      const ligne = corps.evenement == null ? null : timeline.find((l) => l.id === corps.evenement);
      if (ligne === undefined) return { erreur: 'cet événement n\'existe plus, rechargez la page' };
      const evenement = ligne && decrire(m, ligne);
      return { titre: evenement ?? 'Observations', ...demandeRapport({ match: m, score, evenement, faits }) };
    }
    return { erreur: 'type inconnu' };
  }

  app.get('/api/redacteur', (req, res) => {
    res.json(redacteur ? { modele: redacteur.modele } : null);
  });

  app.get('/api/matchs/:id/redactions', (req, res) => {
    res.json(db.prepare('SELECT * FROM redactions WHERE match_id = ? ORDER BY id').all(Number(req.params.id)).map(versApi));
  });

  app.post('/api/matchs/:id/redactions', (req, res) => {
    if (!redacteur) return res.status(503).json({ erreur: 'Qwen n\'est pas branché à ce serveur' });
    const m = lireMatch(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    const { erreur, ...demande } = preparer(m, req.body);
    if (erreur) return res.status(400).json({ erreur });
    // un seul brouillon de débrief par match : le nouveau remplace l'ancien
    if (req.body.type === 'debrief') {
      for (const { id } of db.prepare("SELECT id FROM redactions WHERE match_id = ? AND type = 'debrief'").all(m.id)) effacer(id);
    }
    const r = db.prepare('INSERT INTO redactions (match_id, type, demande, cree_le) VALUES (?, ?, ?, ?)')
      .run(m.id, req.body.type, JSON.stringify(demande), horodatage());
    viderLaFile();
    res.status(202).json(versApi(lire.get(Number(r.lastInsertRowid))));
  });

  // ---- Relecture ----

  function effacer(id) {
    if (enCours?.id === id) enCours.arret.abort();
    db.prepare('DELETE FROM redactions WHERE id = ?').run(id);
  }

  app.put('/api/redactions/:id', (req, res) => {
    const ligne = lire.get(Number(req.params.id));
    if (!ligne || ligne.etat !== 'pret') return res.status(404).json({ erreur: 'brouillon introuvable' });
    const resultat = JSON.parse(ligne.resultat);
    const suivant = ligne.type === 'rapport'
      ? { ...resultat, texte: String(req.body?.texte ?? resultat.texte).slice(0, 2 * FAITS_MAX) }
      : resultat.filter((t) => t.theme !== req.body?.retirer);
    if (suivant.length === 0) {
      effacer(ligne.id);
      return res.json(null);
    }
    db.prepare('UPDATE redactions SET resultat = ? WHERE id = ?').run(JSON.stringify(suivant), ligne.id);
    res.json(versApi(lire.get(ligne.id)));
  });

  app.post('/api/redactions/:id/relancer', (req, res) => {
    const id = Number(req.params.id);
    const { changes } = db.prepare("UPDATE redactions SET etat = 'attente', erreur = NULL, debut_le = NULL WHERE id = ? AND etat IN ('pret', 'echec')").run(id);
    if (changes === 0) return res.status(404).json({ erreur: 'brouillon introuvable' });
    if (redacteur) viderLaFile();
    res.status(202).json(versApi(lire.get(id)));
  });

  app.delete('/api/redactions/:id', (req, res) => {
    effacer(Number(req.params.id));
    res.status(204).end();
  });
}
