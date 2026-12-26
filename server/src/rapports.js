// Rapports d'après-match : ce que l'arbitre a vu, mis au propre, puis relu et copié vers le portail.
//
//   GET    /api/matchs/:id/rapports       rapports du match, prêts ou en cours
//   POST   /api/matchs/:id/rapports       { evenement?, faits, choix? } : confié à 'claude' ou 'qwen'
//   PUT    /api/rapports/:id              { texte } : rapport relu, retouché ou copié tel quel
//   POST   /api/rapports/:id/relancer     { choix? } : nouvel essai, avec la même demande
//   DELETE /api/rapports/:id              rapport effacé, rédaction en cours arrêtée
import { decrire, demandeRapport, nombresInconnus } from './consignes.js';
import { horodatage } from './dates.js';
import { texteDe } from './notes.js';

const FAITS_MAX = 5000;
const MODELE_MAX = 1800;
const A_COMPLETER = '[à préciser';

export function routesRapports(app, db, { relais, lireMatch, detailDe }) {
  const lire = db.prepare("SELECT * FROM redactions WHERE id = ? AND type = 'rapport'");
  const commencer = db.prepare("UPDATE redactions SET etat = 'en_cours', par = ?, debut_le = ? WHERE id = ?");
  const finir = db.prepare('UPDATE redactions SET etat = :etat, resultat = :resultat, erreur = :erreur, fini_le = :fini_le WHERE id = :id');
  const versApi = ({ demande, ...r }) => ({ ...r, titre: JSON.parse(demande).titre, resultat: JSON.parse(r.resultat) });
  const arrets = new Map(); // id du rapport -> AbortController

  db.exec("UPDATE redactions SET etat = 'echec', erreur = 'coupé par un redémarrage du serveur' WHERE etat IN ('attente', 'en_cours')");

  async function rediger(ligne) {
    const { titre, source, ...demande } = JSON.parse(ligne.demande);
    const arret = new AbortController();
    arrets.set(ligne.id, arret);
    try {
      const { recu } = await relais.demander({ choix: ligne.choix, pourClaude: demande, pourQwen: demande, signal: arret.signal, onDebut: (par) => commencer.run(par, horodatage(), ligne.id) });
      const texte = texteDe(recu.texte);
      if (!texte) throw new Error('la réponse est vide');
      finir.run({ id: ligne.id, etat: 'pret', resultat: JSON.stringify({ texte, aVerifier: nombresInconnus(texte, source) }), erreur: null, fini_le: horodatage() });
    } catch (e) {
      finir.run({ id: ligne.id, etat: 'echec', resultat: 'null', erreur: e.message, fini_le: horodatage() });
    }
    arrets.delete(ligne.id);
  }

  // Ton des rapports : le dernier que l'arbitre a relu et complété.
  function dernierCorrige() {
    return db.prepare("SELECT resultat FROM redactions WHERE type = 'rapport' AND etat = 'pret' ORDER BY id DESC").all()
      .map((r) => JSON.parse(r.resultat))
      .find((r) => r.retouche && !r.texte.includes(A_COMPLETER) && r.texte.length <= MODELE_MAX)?.texte;
  }

  app.get('/api/matchs/:id/rapports', (req, res) => {
    res.json(db.prepare("SELECT * FROM redactions WHERE match_id = ? AND type = 'rapport' ORDER BY id").all(Number(req.params.id)).map(versApi));
  });

  app.post('/api/matchs/:id/rapports', (req, res) => {
    const choix = relais.choisir(req.body?.choix);
    if (!choix) return res.status(503).json({ erreur: 'personne ne peut rédiger sur ce serveur' });
    const m = lireMatch(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    const faits = String(req.body?.faits ?? '').trim().slice(0, FAITS_MAX);
    if (!faits) return res.status(400).json({ erreur: 'écrivez d\'abord ce qui s\'est passé' });
    const { score, compteRendu } = detailDe(m);
    const ligne = req.body.evenement == null ? null : compteRendu?.timeline.find((l) => l.id === req.body.evenement);
    if (ligne === undefined) return res.status(400).json({ erreur: 'cet événement n\'existe plus, rechargez la page' });
    const evenement = ligne && decrire(m, ligne);
    const demande = { titre: evenement ?? 'Observations', ...demandeRapport({ match: m, score, evenement, faits, modele: dernierCorrige() }) };
    const r = db.prepare("INSERT INTO redactions (match_id, type, demande, choix, cree_le) VALUES (?, 'rapport', ?, ?, ?)").run(m.id, JSON.stringify(demande), choix, horodatage());
    const cree = lire.get(Number(r.lastInsertRowid));
    rediger(cree);
    res.status(202).json(versApi(cree));
  });

  app.put('/api/rapports/:id', (req, res) => {
    const ligne = lire.get(Number(req.params.id));
    if (ligne?.etat !== 'pret') return res.status(404).json({ erreur: 'rapport introuvable' });
    const resultat = JSON.parse(ligne.resultat);
    const texte = String(req.body?.texte ?? resultat.texte).slice(0, 2 * FAITS_MAX);
    db.prepare('UPDATE redactions SET resultat = ? WHERE id = ?').run(JSON.stringify({ ...resultat, texte, retouche: true }), ligne.id);
    res.json(versApi(lire.get(ligne.id)));
  });

  app.post('/api/rapports/:id/relancer', (req, res) => {
    const id = Number(req.params.id);
    const choix = relais.choisir(req.body?.choix);
    if (!choix) return res.status(503).json({ erreur: 'personne ne peut rédiger sur ce serveur' });
    const { changes } = db.prepare("UPDATE redactions SET etat = 'attente', choix = ?, erreur = NULL, debut_le = NULL WHERE id = ? AND type = 'rapport' AND etat IN ('pret', 'echec')").run(choix, id);
    if (changes === 0) return res.status(404).json({ erreur: 'rapport introuvable' });
    rediger(lire.get(id));
    res.status(202).json(versApi(lire.get(id)));
  });

  app.delete('/api/rapports/:id', (req, res) => {
    const id = Number(req.params.id);
    arrets.get(id)?.abort();
    db.prepare("DELETE FROM redactions WHERE id = ? AND type = 'rapport'").run(id);
    res.status(204).end();
  });
}
