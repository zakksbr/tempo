// Débrief d'un match et point sur la saison, par Claude ou par Qwen, au choix de l'arbitre.
//
//   GET    /api/claude                          { claude, qwen } : qui est branché
//   GET    /api/claude/:sujet                   échanges : 'saison' ou 'match-12'
//   POST   /api/claude/:sujet                   { question, choix? } : confiée à 'claude' ou 'qwen'
//   PUT    /api/claude/echanges/:id/a-garder/:n { garder } : ajouté à Tempo ou écarté
//   DELETE /api/claude/echanges/:id             échange effacé, réponse en cours arrêtée
//   POST   /api/matchs/:id/debrief              débrief écrit ailleurs (reprise d'anciens matchs)
//   POST   /api/matchs/:id/valider              tout ce qui est proposé sur le match est validé
//
// Sur un match, la réponse remplit la grille de notes proposées. Une fois validées, elles sont
// celles de l'arbitre : s'il y revient, un changement de niveau attend sa validation à part, sans
// toucher à la note en place. Qwen retient ce qui est validé (memoire.js).
import { CONSIGNES_DEBRIEF, CONSIGNES_SAISON, FORMAT_DEBRIEF, FORMAT_SAISON, decrireLaSaison, decrireLeMatch } from './consignes.js';
import { aujourdhui, horodatage } from './dates.js';
import { texteDe } from './notes.js';
import { NIVEAUX, estUnCritere, estUnTheme } from './regles.js';

const QUESTION_MAX = 4000;
const HISTORIQUE_MAX = { claude: 12000, qwen: 2500 }; // Qwen lit peu à la fois
const DEBRIEF_MAX = 6000;
const RAISON_MAX = 500;
const EXERCICE_MAX = 1000;

// Exercice et conclusion utilisables d'une réponse -> [{ type, theme, texte, etat }]
function lireAGarder({ exercice, retenir }) {
  const liste = [];
  if (estUnTheme(exercice?.theme) && texteDe(exercice.texte)) {
    liste.push({ type: 'exercice', theme: exercice.theme, texte: texteDe(exercice.texte).slice(0, EXERCICE_MAX), etat: 'propose' });
  }
  if (texteDe(retenir)) liste.push({ type: 'retenir', theme: null, texte: texteDe(retenir).slice(0, 400), etat: 'propose' });
  return liste;
}

function lireCriteres(criteres) {
  return (Array.isArray(criteres) ? criteres : [])
    .map((c) => ({ critere: c?.critere, niveau: NIVEAUX.findIndex((n) => n.code === c?.niveau) + 1, raison: texteDe(c?.raison).slice(0, RAISON_MAX) }))
    .filter((c) => estUnCritere(c.critere) && c.niveau > 0);
}

export function routesDiscussions(app, db, { relais, lireMatch, detailDe, physiqueDe, debriefs, memoire, prioritesDuMoment }) {
  const lire = db.prepare('SELECT * FROM echanges_claude WHERE id = ?');
  const duSujet = db.prepare('SELECT * FROM echanges_claude WHERE sujet = ? ORDER BY id');
  const commencer = db.prepare("UPDATE echanges_claude SET etat = 'en_cours', par = ?, debut_le = ? WHERE id = ?");
  const finir = db.prepare('UPDATE echanges_claude SET etat = :etat, debrief = :debrief, reponse = :reponse, propositions = :propositions, erreur = :erreur, fini_le = :fini_le WHERE id = :id');
  const noterAGarder = db.prepare('UPDATE echanges_claude SET propositions = ? WHERE id = ?');
  const aGarder = (e) => JSON.parse(e.propositions).filter((p) => p.etat); // sans les propositions d'une version précédente
  const versApi = ({ demande, propositions, ...e }) => ({ ...e, aGarder: aGarder({ propositions }) });
  const attendu = (e) => e.etat === 'attente' || e.etat === 'en_cours';

  // Coupé par un redémarrage : pas relancé seul, l'abonnement est compté.
  db.exec("UPDATE echanges_claude SET etat = 'echec', erreur = 'coupé par un redémarrage du serveur' WHERE etat IN ('attente', 'en_cours')");

  // 'match-12' -> { sujet, m }, 'saison' -> { sujet }, ou null
  function lireSujet(sujet) {
    if (sujet === 'saison') return { sujet };
    const m = /^match-\d+$/.test(sujet) && lireMatch(Number(sujet.slice(6)));
    return m ? { sujet, m } : null;
  }

  const lireUnMatch = (m) => ({ ...detailDe(m), physique: physiqueDe(m.id), ecrit: memoire.debriefDe(m.id) });

  function decrireSaison() {
    const passes = db.prepare('SELECT * FROM matchs WHERE substr(date, 1, 10) <= ? ORDER BY date').all(aujourdhui());
    return decrireLaSaison({ ...prioritesDuMoment(), matchs: passes.map(lireUnMatch), enseignements: memoire.enseignements() });
  }

  // Ce qui part chez Claude, et chez Qwen s'il est choisi ou doit le remplacer. Claude lit le reste
  // de Tempo avec ses outils ; Qwen ne sait pas le faire, il reçoit tout dans le texte.
  function composer({ sujet, m }, question) {
    const passes = duSujet.all(sujet).filter((e) => e.etat === 'pret').map((e) => `Arbitre : ${e.question}\nToi : ${e.reponse || e.debrief}`);
    const assembler = (debut, max) => [
      debut,
      passes.length > 0 && `Début de la discussion :\n${passes.join('\n\n').slice(-max)}`,
      `Arbitre : ${question}`,
    ].filter(Boolean).join('\n\n');
    const pourQwen = (consignes, format, texte) => ({ consignes, format, texte: `${assembler(texte, HISTORIQUE_MAX.qwen)}\n\nRéponds en JSON.` });
    if (!m) {
      const jour = `Nous sommes le ${aujourdhui()}.`;
      return {
        pourClaude: { consignes: `${CONSIGNES_SAISON}\nLis le carnet avec tes outils avant de répondre.`, format: FORMAT_SAISON, texte: assembler(jour, HISTORIQUE_MAX.claude) },
        pourQwen: pourQwen(`${CONSIGNES_SAISON}\nTout ce que contient le carnet est dans le message.`, FORMAT_SAISON, `${jour}\n\n${decrireSaison()}`),
      };
    }
    const match = lireUnMatch(m);
    const texte = decrireLeMatch({ ...match, match: m, ecrit: duSujet.all(sujet).findLast((e) => e.debrief)?.debrief });
    return {
      pourClaude: { consignes: `${CONSIGNES_DEBRIEF}\nTes outils lisent le reste de sa saison : sers-t'en si un autre match éclaire celui-ci.`, format: FORMAT_DEBRIEF, texte: assembler(texte, HISTORIQUE_MAX.claude) },
      pourQwen: pourQwen(CONSIGNES_DEBRIEF + memoire.rappeler([m.bilan, question].join('\n'), m.id), FORMAT_DEBRIEF, texte),
    };
  }

  // Notes proposées sur le match. Un critère que l'arbitre a déjà validé n'est pas touché : le
  // changement est renvoyé, à garder ou à écarter. Une note d'observateur ne change jamais.
  function proposerLaGrille(matchId, criteres) {
    const enPlace = new Map(debriefs.notesDe(matchId).map((n) => [n.critere, n]));
    const changements = [];
    for (const { critere, niveau, raison } of criteres) {
      const actuelle = enPlace.get(critere);
      if (actuelle?.auteur !== 'arbitre') debriefs.noter(matchId, critere, { niveau, raison, auteur: 'propose' });
      else if (actuelle.niveau !== niveau) changements.push({ type: 'critere', critere, niveau, texte: raison, etat: 'propose' });
    }
    return changements;
  }

  const cleDe = (p) => `${p.type}-${p.critere ?? ''}`;

  // Une nouvelle proposition remplace celle du même genre qui attendait encore.
  function remplacer(sujet, nouvelles) {
    const cles = nouvelles.map(cleDe);
    for (const e of duSujet.all(sujet)) {
      const liste = aGarder(e);
      if (!liste.some((p) => p.etat === 'propose' && cles.includes(cleDe(p)))) continue;
      noterAGarder.run(JSON.stringify(liste.map((p) => (p.etat === 'propose' && cles.includes(cleDe(p)) ? { ...p, etat: 'remplace' } : p))), e.id);
    }
  }

  // Enregistre une réponse reçue de Claude, de Qwen ou d'ailleurs.
  function enregistrer(e, recu) {
    const criteres = e.match_id ? lireCriteres(recu.criteres) : [];
    const debrief = e.match_id ? texteDe(recu.debrief).slice(0, DEBRIEF_MAX) : '';
    const reponse = texteDe(recu.reponse);
    if (!debrief && !reponse && criteres.length === 0) throw new Error('la réponse est vide');
    const propositions = [...proposerLaGrille(e.match_id, criteres), ...lireAGarder(recu)];
    remplacer(e.sujet, propositions);
    finir.run({ id: e.id, etat: 'pret', debrief, reponse, propositions: JSON.stringify(propositions), erreur: null, fini_le: horodatage() });
  }

  const arrets = new Map(); // id de l'échange -> AbortController

  async function repondre(e) {
    const arret = new AbortController();
    arrets.set(e.id, arret);
    try {
      const { recu } = await relais.demander({ ...JSON.parse(e.demande), choix: e.choix, signal: arret.signal, onDebut: (par) => commencer.run(par, horodatage(), e.id) });
      arret.signal.throwIfAborted(); // effacé pendant la réponse : rien ne doit s'ajouter au match
      enregistrer(e, recu);
    } catch (erreur) {
      finir.run({ id: e.id, etat: 'echec', debrief: '', reponse: '', propositions: '[]', erreur: erreur.message, fini_le: horodatage() });
    }
    arrets.delete(e.id);
  }

  // Ajoute à Tempo un exercice, une conclusion ou un changement de niveau.
  function garder(matchId, p) {
    if (p.type === 'exercice') debriefs.ajouterConseil({ theme: p.theme, type: 'exercice', texte: p.texte, fait: 0 });
    else if (p.type === 'critere') debriefs.noter(matchId, p.critere, { niveau: p.niveau, raison: p.texte, auteur: 'arbitre' });
    else memoire.retenir(p);
  }

  // ---- Routes ----

  app.get('/api/claude', (req, res) => res.json({ claude: relais.claude, qwen: relais.qwen }));

  app.get('/api/claude/:sujet', (req, res) => res.json(duSujet.all(req.params.sujet).map(versApi)));

  app.post('/api/claude/:sujet', (req, res) => {
    const sujet = lireSujet(req.params.sujet);
    const question = texteDe(req.body?.question);
    if (!sujet) return res.status(404).json({ erreur: 'sujet inconnu' });
    const choix = relais.choisir(req.body?.choix);
    if (!choix) return res.status(503).json({ erreur: 'personne ne peut répondre sur ce serveur' });
    if (!question || question.length > QUESTION_MAX) return res.status(400).json({ erreur: 'écrivez votre question, en moins de 4000 caractères' });
    if (duSujet.all(sujet.sujet).some(attendu)) return res.status(409).json({ erreur: 'une réponse est déjà en cours' });
    // un essai raté laisse la place au suivant
    db.prepare("DELETE FROM echanges_claude WHERE sujet = ? AND etat = 'echec'").run(sujet.sujet);
    const r = db.prepare('INSERT INTO echanges_claude (sujet, match_id, question, demande, choix, cree_le) VALUES (?, ?, ?, ?, ?, ?)')
      .run(sujet.sujet, sujet.m?.id ?? null, question, JSON.stringify(composer(sujet, question)), choix, horodatage());
    const e = lire.get(Number(r.lastInsertRowid));
    repondre(e);
    res.status(202).json(versApi(e));
  });

  app.put('/api/claude/echanges/:id/a-garder/:n', (req, res) => {
    const e = lire.get(Number(req.params.id));
    const liste = e ? aGarder(e) : [];
    const n = Number(req.params.n);
    if (liste[n]?.etat !== 'propose') return res.status(404).json({ erreur: 'déjà traité, rechargez la page' });
    if (req.body?.garder) garder(e.match_id, liste[n]);
    noterAGarder.run(JSON.stringify(liste.with(n, { ...liste[n], etat: req.body?.garder ? 'garde' : 'ecarte' })), e.id);
    res.json(versApi(lire.get(e.id)));
  });

  app.delete('/api/claude/echanges/:id', (req, res) => {
    const id = Number(req.params.id);
    arrets.get(id)?.abort();
    db.prepare('DELETE FROM echanges_claude WHERE id = ?').run(id);
    res.status(204).end();
  });

  app.post('/api/matchs/:id/debrief', (req, res) => {
    const m = lireMatch(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    if (!texteDe(req.body?.debrief)) return res.status(400).json({ erreur: 'débrief vide' });
    const r = db.prepare(`INSERT INTO echanges_claude (sujet, match_id, question, demande, choix, par, cree_le)
      VALUES (?, ?, 'Débriefe ce match.', '{}', 'claude', 'claude', ?)`).run(`match-${m.id}`, m.id, horodatage());
    const id = Number(r.lastInsertRowid);
    enregistrer(lire.get(id), req.body);
    res.status(201).json(versApi(lire.get(id)));
  });

  app.post('/api/matchs/:id/valider', (req, res) => {
    const m = lireMatch(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    for (const e of duSujet.all(`match-${m.id}`)) {
      const liste = aGarder(e);
      liste.filter((p) => p.etat === 'propose').forEach((p) => garder(m.id, p));
      noterAGarder.run(JSON.stringify(liste.map((p) => (p.etat === 'propose' ? { ...p, etat: 'garde' } : p))), e.id);
    }
    db.prepare("UPDATE echanges_claude SET valide = 1 WHERE match_id = ? AND etat = 'pret'").run(m.id);
    res.json({ notes: debriefs.confirmer(m.id) });
  });
}
