// Brouillons rédigés par Qwen, l'un après l'autre et en arrière-plan.
//
//   GET    /api/redacteur                 { modele, exemples }, ou null si Qwen n'est pas branché
//   GET    /api/matchs/:id/redactions     brouillons du match, prêts ou en cours
//   POST   /api/matchs/:id/redactions     { type: 'debrief' } ou { type: 'rapport', evenement?, faits }
//   GET    /api/bilans                    point sur la saison, prêt ou en cours
//   POST   /api/bilans                    nouveau point, l'ancien est remplacé
//   PUT    /api/redactions/:id            { texte } : rapport retouché
//                                         { retirer: n } : proposition ignorée
//                                         { modifier: { n, version, ...saisie } } : saisie gardée, pas encore ajoutée
//                                         { couper: { n, ...saisie } } : proposition coupée en deux thèmes
//   POST   /api/redactions/:id/garder     { n, theme, evaluation?, constat, a_travailler } : proposition relue,
//                                         ajoutée au débrief et retenue comme exemple
//   POST   /api/redactions/:id/relancer   nouvel essai, avec la même demande
//   DELETE /api/redactions/:id            brouillon effacé, rédaction en cours arrêtée
//
// Rien n'est ajouté au débrief sans une relecture de l'arbitre.
import { decrire, demandeBilan, demandeDebrief, demandeRapport, lireBilan, lireDebrief, lireRapport } from './consignes.js';
import { horodatage } from './dates.js';
import { couperEnDeux } from './notes.js';
import { estUnTheme, validerDebrief } from './regles.js';

const LECTURES = { debrief: lireDebrief, rapport: lireRapport, bilan: lireBilan };
const FAITS_MAX = 5000;
const MODELE_MAX = 1800;
const A_COMPLETER = '[à préciser';

const joindre = (...textes) => textes.map((t) => t?.trim()).filter(Boolean).join('\n');

// Ce que l'arbitre a changé dans une proposition, avant de l'ajouter au débrief.
function lireSaisie(corps) {
  const { debrief } = validerDebrief(corps);
  return debrief && { ...debrief, theme: estUnTheme(corps.theme) ? corps.theme : null };
}

// Brouillons d'avant la numérotation des propositions : repérés par leur thème.
function lireResultat({ type, resultat }) {
  const lu = JSON.parse(resultat);
  return type === 'debrief' && lu ? lu.map((p) => ({ n: p.theme, notes: [], ...p })) : lu;
}

export function routesRedactions(app, db, services) {
  const { redacteur, lireMatch, detailDe, physiqueDe, matiereDuBilan, exemples, enregistrerDebrief } = services;
  const lire = db.prepare('SELECT * FROM redactions WHERE id = ?');
  const noter = db.prepare('UPDATE redactions SET etat = :etat, resultat = :resultat, erreur = :erreur, fini_le = :fini_le WHERE id = :id');
  const versApi = ({ demande, ...r }) => ({ ...r, titre: JSON.parse(demande).titre, resultat: lireResultat(r) });

  // ---- File d'attente : le serveur n'a pas la puissance d'en mener deux de front ----

  let enCours = null; // { id, arret }

  async function rediger(ligne) {
    const { consignes, texte, format, ...matiere } = JSON.parse(ligne.demande);
    const arret = new AbortController();
    enCours = { id: ligne.id, arret };
    db.prepare("UPDATE redactions SET etat = 'en_cours', debut_le = ? WHERE id = ?").run(horodatage(), ligne.id);
    try {
      const reponse = await redacteur.demander({ consignes, texte, format, signal: arret.signal });
      const resultat = LECTURES[ligne.type](reponse, { source: texte, idees: [], ...matiere });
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

  // Ton des rapports : le dernier que l'arbitre a retouché et complété.
  function dernierRapportCorrige() {
    return db.prepare("SELECT resultat FROM redactions WHERE type = 'rapport' AND etat = 'pret' ORDER BY id DESC").all()
      .map((r) => JSON.parse(r.resultat))
      .find((r) => r.retouche && !r.texte.includes(A_COMPLETER) && r.texte.length <= MODELE_MAX)?.texte;
  }

  function preparer(m, corps) {
    const { score, compteRendu } = detailDe(m);
    const timeline = compteRendu?.timeline ?? [];
    if (corps?.type === 'debrief') {
      if (!m.bilan) return { erreur: 'écrivez d\'abord vos notes à chaud' };
      return { titre: 'Débrief', ...demandeDebrief({ match: m, score, timeline, physique: physiqueDe(m.id), exemples: exemples.pour(m.bilan) }) };
    }
    if (corps?.type === 'rapport') {
      const faits = String(corps.faits ?? '').trim().slice(0, FAITS_MAX);
      if (!faits) return { erreur: 'écrivez d\'abord ce qui s\'est passé' };
      const ligne = corps.evenement == null ? null : timeline.find((l) => l.id === corps.evenement);
      if (ligne === undefined) return { erreur: 'cet événement n\'existe plus, rechargez la page' };
      const evenement = ligne && decrire(m, ligne);
      return { titre: evenement ?? 'Observations', ...demandeRapport({ match: m, score, evenement, faits, modele: dernierRapportCorrige() }) };
    }
    return { erreur: 'type inconnu' };
  }

  app.get('/api/redacteur', (req, res) => {
    res.json(redacteur ? { modele: redacteur.modele, exemples: exemples.nombre() } : null);
  });

  app.get('/api/matchs/:id/redactions', (req, res) => {
    res.json(db.prepare('SELECT * FROM redactions WHERE match_id = ? ORDER BY id').all(Number(req.params.id)).map(versApi));
  });

  // `remplacer` : un seul brouillon de ce type à la fois, le nouveau prend la place de l'ancien.
  function lancer({ matchId, type, demande, remplacer }) {
    if (remplacer) {
      for (const { id } of db.prepare('SELECT id FROM redactions WHERE match_id IS ? AND type = ?').all(matchId, type)) effacer(id);
    }
    const r = db.prepare('INSERT INTO redactions (match_id, type, demande, cree_le) VALUES (?, ?, ?, ?)')
      .run(matchId, type, JSON.stringify(demande), horodatage());
    viderLaFile();
    return versApi(lire.get(Number(r.lastInsertRowid)));
  }

  const exigerQwen = (req, res, next) => {
    if (redacteur) return next();
    return res.status(503).json({ erreur: 'Qwen n\'est pas branché à ce serveur' });
  };

  app.get('/api/bilans', (req, res) => {
    res.json(db.prepare("SELECT * FROM redactions WHERE type = 'bilan' ORDER BY id").all().map(versApi));
  });

  app.post('/api/bilans', exigerQwen, (req, res) => {
    const matiere = matiereDuBilan();
    if (matiere.observations.length === 0) return res.status(400).json({ erreur: 'pas encore assez de matchs débriefés' });
    res.status(202).json(lancer({ matchId: null, type: 'bilan', demande: { titre: 'Point sur la saison', ...demandeBilan(matiere) }, remplacer: true }));
  });

  app.post('/api/matchs/:id/redactions', exigerQwen, (req, res) => {
    const m = lireMatch(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    const { erreur, ...demande } = preparer(m, req.body);
    if (erreur) return res.status(400).json({ erreur });
    res.status(202).json(lancer({ matchId: m.id, type: req.body.type, demande, remplacer: req.body.type === 'debrief' }));
  });

  // ---- Relecture ----

  function effacer(id) {
    if (enCours?.id === id) enCours.arret.abort();
    db.prepare('DELETE FROM redactions WHERE id = ?').run(id);
  }

  app.put('/api/redactions/:id', (req, res) => {
    const ligne = lire.get(Number(req.params.id));
    if (!ligne || ligne.etat !== 'pret') return res.status(404).json({ erreur: 'brouillon introuvable' });
    const resultat = lireResultat(ligne);
    if (ligne.type === 'debrief') return res.json(relire(ligne, resultat, req.body ?? {}));
    if (ligne.type !== 'rapport') return res.status(400).json({ erreur: 'ce texte ne se corrige pas' });
    const texte = String(req.body?.texte ?? resultat.texte).slice(0, 2 * FAITS_MAX);
    db.prepare('UPDATE redactions SET resultat = ? WHERE id = ?').run(JSON.stringify({ ...resultat, texte, retouche: true }), ligne.id);
    res.json(versApi(lire.get(ligne.id)));
  });

  app.post('/api/redactions/:id/relancer', (req, res) => {
    const id = Number(req.params.id);
    const { changes } = db.prepare("UPDATE redactions SET etat = 'attente', erreur = NULL, debut_le = NULL WHERE id = ? AND etat IN ('pret', 'echec')").run(id);
    if (changes === 0) return res.status(404).json({ erreur: 'brouillon introuvable' });
    if (redacteur) viderLaFile();
    res.status(202).json(versApi(lire.get(id)));
  });

  app.post('/api/redactions/:id/garder', (req, res) => {
    const ligne = lire.get(Number(req.params.id));
    const propositions = ligne?.type === 'debrief' && ligne.etat === 'pret' ? lireResultat(ligne) : [];
    const proposition = propositions.find((p) => p.n === req.body?.n);
    if (!proposition) return res.status(404).json({ erreur: 'proposition introuvable, rechargez la page' });
    const { theme } = req.body;
    const garde = lireSaisie(req.body);
    if (!garde) return res.status(400).json({ erreur: 'évaluation inconnue' });
    if (!estUnTheme(theme)) return res.status(400).json({ erreur: 'choisissez le thème' });
    if (!garde.constat && !garde.a_travailler) return res.status(400).json({ erreur: 'texte vide' });

    const actuel = detailDe(lireMatch(ligne.match_id)).debriefs.find((d) => d.theme === theme);
    const { debrief } = validerDebrief({
      evaluation: garde.evaluation ?? actuel?.evaluation,
      constat: joindre(actuel?.constat, garde.constat),
      a_travailler: joindre(actuel?.a_travailler, garde.a_travailler),
    });
    enregistrerDebrief(ligne.match_id, theme, debrief);
    exemples.retenir({
      note: proposition.notes.join('\n'), theme, constat: garde.constat, a_travailler: garde.a_travailler,
      corrige: theme !== proposition.theme || garde.constat !== proposition.constat || garde.a_travailler !== proposition.a_travailler,
    });
    res.json({ debrief: { theme, ...debrief }, redaction: garderLeReste(ligne, propositions, proposition.n) });
  });

  function relire(ligne, propositions, { retirer, modifier, couper }) {
    if (retirer !== undefined) return garderLeReste(ligne, propositions, retirer);
    const demande = modifier ?? couper;
    const rang = propositions.findIndex((p) => p.n === demande?.n);
    const saisie = lireSaisie(demande);
    // une saisie partie avant que la proposition soit coupée ou ajoutée arrive trop tard : ignorée
    const perimee = modifier && propositions[rang]?.version !== modifier.version;
    if (rang < 0 || !saisie || perimee) return versApi(ligne);
    const p = propositions[rang];
    if (modifier) return enregistrerPropositions(ligne, propositions.with(rang, { ...p, saisie }));

    const [debut, suite] = couperEnDeux(saisie.constat);
    const version = (p.version ?? 0) + 1;
    const n = Math.max(...propositions.map((x) => Number(x.n) || 0)) + 1;
    return enregistrerPropositions(ligne, propositions.toSpliced(rang, 1,
      { ...p, version, saisie: { ...saisie, constat: debut } },
      { ...p, n, version, saisie: { theme: null, evaluation: null, constat: suite, a_travailler: '' } }));
  }

  function enregistrerPropositions(ligne, propositions) {
    db.prepare('UPDATE redactions SET resultat = ? WHERE id = ?').run(JSON.stringify(propositions), ligne.id);
    return versApi(lire.get(ligne.id));
  }

  // Retire une proposition relue ; le brouillon disparaît avec la dernière.
  function garderLeReste(ligne, propositions, n) {
    const reste = propositions.filter((p) => p.n !== n);
    if (reste.length === 0) {
      effacer(ligne.id);
      return null;
    }
    return enregistrerPropositions(ligne, reste);
  }

  app.delete('/api/redactions/:id', (req, res) => {
    effacer(Number(req.params.id));
    res.status(204).end();
  });
}
