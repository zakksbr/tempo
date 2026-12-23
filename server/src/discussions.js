// Débrief d'un match par Claude ou Qwen, et questions à Claude sur la saison.
//
//   GET    /api/claude                          { claude, qwen } : qui est branché
//   GET    /api/claude/:sujet                   échanges : 'saison' ou 'match-12'
//   POST   /api/claude/:sujet                   { question, choix? } : confiée à 'claude' ou 'qwen'
//   PUT    /api/claude/echanges/:id/a-garder/:n { garder } : exercice ou conclusion, ajouté ou écarté
//   DELETE /api/claude/echanges/:id             échange effacé, réponse en cours arrêtée
//   POST   /api/matchs/:id/valider              débrief validé : la grille, l'exercice et la conclusion
//
// Sur un match, la réponse remplit la grille de notes proposées ; elles ne comptent comme
// celles de l'arbitre qu'une fois validées, et Qwen retient alors le débrief (memoire.js).
import { CONSIGNES_DEBRIEF, CONSIGNES_SAISON, FORMAT_DEBRIEF, FORMAT_SAISON, decrireLeMatch } from './consignes.js';
import { horodatage } from './dates.js';
import { NIVEAUX, estUnCritere, estUnTheme } from './regles.js';

const QUESTION_MAX = 4000;
const HISTORIQUE_MAX = { claude: 12000, qwen: 2500 }; // Qwen lit peu à la fois
const RAISON_MAX = 500;
const EXERCICE_MAX = 1000;

const texteDe = (valeur) => (typeof valeur === 'string' ? valeur.trim() : '');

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

export function routesDiscussions(app, db, { relais, lireMatch, detailDe, physiqueDe, debriefs, memoire }) {
  const lire = db.prepare('SELECT * FROM echanges_claude WHERE id = ?');
  const duSujet = db.prepare('SELECT * FROM echanges_claude WHERE sujet = ? ORDER BY id');
  const commencer = db.prepare("UPDATE echanges_claude SET etat = 'en_cours', par = ?, debut_le = ? WHERE id = ?");
  const finir = db.prepare('UPDATE echanges_claude SET etat = :etat, reponse = :reponse, propositions = :propositions, erreur = :erreur, fini_le = :fini_le WHERE id = :id');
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

  // Ce qui part chez Claude, et chez Qwen s'il doit le remplacer. Qwen ne sait pas lire Tempo
  // tout seul : il ne peut répondre que sur un match, avec tout dans le texte.
  function composer({ sujet, m }, question) {
    const passes = duSujet.all(sujet).filter((e) => e.etat === 'pret').map((e) => `Arbitre : ${e.question}\nToi : ${e.reponse}`);
    const assembler = (debut, max) => [
      debut,
      passes.length > 0 && `Début de la discussion :\n${passes.join('\n\n').slice(-max)}`,
      `Arbitre : ${question}`,
    ].filter(Boolean).join('\n\n');
    if (!m) {
      return { pourClaude: { consignes: CONSIGNES_SAISON, format: FORMAT_SAISON, texte: assembler(`Nous sommes le ${horodatage().slice(0, 10)}.`, HISTORIQUE_MAX.claude) } };
    }
    const match = decrireLeMatch({ ...detailDe(m), physique: physiqueDe(m.id) });
    const mots = [m.bilan, question].join('\n');
    return {
      pourClaude: { consignes: `${CONSIGNES_DEBRIEF}\nTes outils lisent le reste de sa saison : sers-t'en si un autre match éclaire celui-ci.`, format: FORMAT_DEBRIEF, texte: assembler(match, HISTORIQUE_MAX.claude) },
      pourQwen: { consignes: CONSIGNES_DEBRIEF + memoire.rappeler(mots, m.id), format: FORMAT_DEBRIEF, texte: `${assembler(match, HISTORIQUE_MAX.qwen)}\n\nRéponds en JSON.` },
    };
  }

  const arrets = new Map(); // id de l'échange -> AbortController

  async function repondre(e) {
    const arret = new AbortController();
    arrets.set(e.id, arret);
    try {
      const { recu } = await relais.demander({ ...JSON.parse(e.demande), choix: e.choix, signal: arret.signal, onDebut: (par) => commencer.run(par, horodatage(), e.id) });
      const criteres = e.match_id ? lireCriteres(recu.criteres) : [];
      const reponse = texteDe(recu.reponse);
      if (!reponse && criteres.length === 0) throw new Error('la réponse est vide');
      // refusé sans bruit si l'arbitre ou un observateur a déjà noté ce critère
      for (const { critere, ...note } of criteres) debriefs.noter(e.match_id, critere, { ...note, auteur: 'propose' });
      finir.run({ id: e.id, etat: 'pret', reponse, propositions: JSON.stringify(lireAGarder(recu)), erreur: null, fini_le: horodatage() });
    } catch (erreur) {
      finir.run({ id: e.id, etat: 'echec', reponse: '', propositions: '[]', erreur: erreur.message, fini_le: horodatage() });
    }
    arrets.delete(e.id);
  }

  // Ajoute à Tempo un exercice ou une conclusion.
  function garder(p) {
    if (p.type === 'exercice') debriefs.ajouterConseil({ theme: p.theme, type: 'exercice', texte: p.texte, fait: 0 });
    else memoire.retenir(p);
  }

  // ---- Routes ----

  app.get('/api/claude', (req, res) => res.json({ claude: relais.claude, qwen: relais.qwen }));

  app.get('/api/claude/:sujet', (req, res) => res.json(duSujet.all(req.params.sujet).map(versApi)));

  app.post('/api/claude/:sujet', (req, res) => {
    const sujet = lireSujet(req.params.sujet);
    const question = texteDe(req.body?.question);
    if (!sujet) return res.status(404).json({ erreur: 'sujet inconnu' });
    const choix = relais.choisir(req.body?.choix, Boolean(sujet.m));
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
    if (req.body?.garder) garder(liste[n]);
    noterAGarder.run(JSON.stringify(liste.with(n, { ...liste[n], etat: req.body?.garder ? 'garde' : 'ecarte' })), e.id);
    res.json(versApi(lire.get(e.id)));
  });

  app.delete('/api/claude/echanges/:id', (req, res) => {
    const id = Number(req.params.id);
    arrets.get(id)?.abort();
    db.prepare('DELETE FROM echanges_claude WHERE id = ?').run(id);
    res.status(204).end();
  });

  // Seul le dernier exercice et la dernière conclusion comptent : une réponse corrigée remplace la précédente.
  app.post('/api/matchs/:id/valider', (req, res) => {
    const m = lireMatch(Number(req.params.id));
    if (!m) return res.status(404).json({ erreur: 'match introuvable' });
    const derniere = duSujet.all(`match-${m.id}`).findLast((e) => aGarder(e).length > 0);
    if (derniere) {
      const liste = aGarder(derniere);
      liste.filter((p) => p.etat === 'propose').forEach(garder);
      noterAGarder.run(JSON.stringify(liste.map((p) => (p.etat === 'propose' ? { ...p, etat: 'garde' } : p))), derniere.id);
    }
    res.json({ notes: debriefs.confirmer(m.id) });
  });
}
