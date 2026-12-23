// Les outils donnés à Claude. Lecture : un texte Markdown composé à partir de l'API.
// Écriture : des ajouts, que l'arbitre a relus et acceptés dans la discussion.
import { CRITERES, NIVEAUX, RESSENTIS, THEMES } from '../server/src/regles.js';

const DELAI_MS = 20000;
const LECTURE = { readOnlyHint: true, openWorldHint: false };
const AJOUT = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const ACCORD = ' Montre d\'abord le texte exact à l\'arbitre et attends son accord.';

const LE_MATCH = { type: 'string', description: 'Date du match (AAAA-MM-JJ) ou son identifiant' };
const LE_THEME = { type: 'string', enum: THEMES.map((t) => t.cle) };
const parametres = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });

export const OUTILS = [
  {
    name: 'saison',
    title: 'Saison',
    description: 'Vue d\'ensemble : tous les matchs (score, rôle, ressenti, physique), le niveau actuel sur chaque critère de la grille et les priorités du prochain match.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: LECTURE,
  },
  {
    name: 'match',
    title: 'Un match',
    description: 'Tout sur un match : timeline, notes à chaud, débrief par thème, grille avec les raisons, physique par mi-temps.',
    inputSchema: parametres({ match: LE_MATCH }, ['match']),
    annotations: LECTURE,
  },
  {
    name: 'theme',
    title: 'Un thème',
    description: `Un thème sur toute la saison : notes de la grille, constats match par match, conseils et exercices. Thèmes : ${THEMES.map((t) => `${t.cle} (${t.nom})`).join(', ')}.`,
    inputSchema: parametres({ theme: LE_THEME }, ['theme']),
    annotations: LECTURE,
  },
  {
    name: 'ajouter_notes',
    title: 'Ajouter aux notes à chaud',
    description: `Ajoute un texte à la suite des notes à chaud d'un match.${ACCORD}`,
    inputSchema: parametres({ match: LE_MATCH, texte: { type: 'string' } }, ['match', 'texte']),
    annotations: AJOUT,
  },
  {
    name: 'ajouter_debrief',
    title: 'Ajouter au débrief',
    description: `Ajoute un constat ou un point à travailler à un thème du débrief d'un match, à la suite de ce qui est écrit. Écris à la première personne, comme l'arbitre.${ACCORD}`,
    inputSchema: parametres({
      match: LE_MATCH,
      theme: LE_THEME,
      constat: { type: 'string', description: 'Ce qui s\'est passé' },
      a_travailler: { type: 'string', description: 'Ce qu\'il change au prochain match' },
      mots: { type: 'string', description: 'Les mots exacts de l\'arbitre dont vient ce texte. Qwen, le modèle de son serveur, s\'en sert pour apprendre sa façon d\'écrire.' },
    }, ['match', 'theme']),
    annotations: AJOUT,
  },
  {
    name: 'noter_critere',
    title: 'Noter un critère',
    description: `Donne ou change la note d'un critère de la grille pour un match. L'ancienne note est remplacée, sauf celle d'un observateur.${ACCORD}`,
    inputSchema: parametres({
      match: LE_MATCH,
      critere: { type: 'string', enum: CRITERES.map((c) => c.cle), description: CRITERES.map((c) => `${c.cle} : ${c.nom}`).join(' ; ') },
      niveau: { type: 'string', enum: NIVEAUX.map((n) => n.code) },
      raison: { type: 'string', description: 'Ce qui justifie la note, en une phrase' },
    }, ['match', 'critere', 'niveau', 'raison']),
    annotations: { ...AJOUT, destructiveHint: true },
  },
  {
    name: 'exercice',
    title: 'Exercice',
    description: `Ajoute un exercice à travailler (theme et texte), ou marque un exercice comme acquis (acquis : son numéro, donné par l'outil "theme").${ACCORD}`,
    inputSchema: parametres({ theme: LE_THEME, texte: { type: 'string' }, acquis: { type: 'integer' } }),
    annotations: { ...AJOUT, idempotentHint: false },
  },
  {
    name: 'retenir',
    title: 'Retenir une conclusion',
    description: `Garde dans Tempo une conclusion durable tirée de la discussion, que Qwen et toi relirez ensuite. Une phrase, 400 caractères au plus, avec les dates des matchs qui l'appuient. Propose-le à la fin d'une analyse.${ACCORD}`,
    inputSchema: parametres({ texte: { type: 'string' }, theme: LE_THEME }, ['texte']),
    annotations: AJOUT,
  },
];

async function joindre(chemin, options) {
  const adresse = (process.env.TEMPO_ADRESSE ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(adresse)) throw new Error('L\'adresse de Tempo n\'est pas réglée dans l\'extension.');
  try {
    return await fetch(adresse + chemin, { ...options, signal: AbortSignal.timeout(DELAI_MS) });
  } catch {
    throw new Error('Tempo ne répond pas. Tailscale est-il actif sur le Mac ?');
  }
}

async function lire(chemin) {
  const r = await joindre(chemin);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Tempo a répondu par une erreur ${r.status}.`);
  return r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
}

// Un refus de Tempo (texte trop long, note de l'observateur) est rendu avec sa raison.
async function ecrire(method, chemin, corps) {
  const r = await joindre(chemin, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  const recu = await r.json().catch(() => null);
  if (r.ok) return recu;
  if (r.status === 404 && !recu) throw new Error('Le serveur de Tempo n\'est pas à jour.');
  throw new Error(`Rien n'a été enregistré : ${recu?.erreurs?.join(', ') ?? recu?.erreur ?? `erreur ${r.status}`}.`);
}

const jour = (m) => m.date.slice(0, 10);
const affiche = (m) => `${m.nom_dom || m.equipe_dom} ${m.score ? m.score.join('-') : '-'} ${m.nom_ext || m.equipe_ext}`;
const nomDuTheme = (cle) => THEMES.find((t) => t.cle === cle).nom;
const nomDuCritere = (cle) => CRITERES.find((c) => c.cle === cle).nom;
const km = (metres) => `${(metres / 1000).toFixed(1).replace('.', ',')} km`;
const section = (titre, lignes) => (lignes.length > 0 ? [`## ${titre}`, '', ...lignes, ''] : []);
const AUTEURS = { observateur: ' (observateur)', propose: ' (à confirmer)' };
const note = (n) => `${NIVEAUX[n.niveau - 1].code}${AUTEURS[n.auteur] ?? ''}${n.raison ? `. ${n.raison}` : ''}`;

const enChiffres = (p) => `${km(p.distance)}, ${p.hauteIntensite} m au-dessus de 18 km/h, vitesse max ${String(p.vitesseMax ?? '?').replace('.', ',')} km/h, `
  + `cardio ${p.fcMoyenne ?? '?'} (max ${p.fcMax ?? '?'}), ${p.couloirCentral ?? '?'} % du temps dans le tiers central`;

async function saison() {
  const [matchs, suivi, progres, retenus] = await Promise.all(['matchs', 'debriefs', 'progres', 'enseignements'].map((x) => lire(`/api/${x}`)));
  if (!suivi?.niveaux || !progres || !retenus) throw new Error('Le serveur de Tempo n\'est pas à jour.');
  const physiques = await Promise.all(matchs.map((m) => (m.aVenir ? null : lire(`/api/matchs/${m.id}/physique`))));
  const lignes = matchs.map((m, i) => [
    `- ${jour(m)} : ${affiche(m)}`,
    m.epreuve,
    m.role === 1 ? 'assistant' : 'central',
    m.aVenir && 'à venir',
    m.ressenti && `ressenti ${RESSENTIS[m.ressenti - 1].toLowerCase()}`,
    physiques[i] && enChiffres(physiques[i].total),
  ].filter(Boolean).join(', '));
  return [
    '# Saison', '',
    ...section('Matchs', lignes),
    ...section('Niveau actuel, d\'après les trois derniers matchs notés', CRITERES.map((c) => (
      `- ${c.nom} (thème ${c.theme}) : ${suivi.niveaux[c.cle] ? NIVEAUX[suivi.niveaux[c.cle] - 1].code : 'pas noté'}`))),
    ...section('Priorités du prochain match', progres.priorites.map((p) => (
      `- ${nomDuCritere(p.critere)}. ${p.raison}${p.exercices[0] ? ` Exercice noté : ${p.exercices[0].texte}` : ''}`))),
    ...section('Conclusions déjà retenues', retenus.map((e) => `- ${e.theme ? `${nomDuTheme(e.theme)} : ` : ''}${e.texte}`)),
  ].join('\n');
}

async function trouver(choix) {
  const matchs = await lire('/api/matchs');
  const demande = String(choix ?? '').trim();
  const trouves = matchs.filter((m) => String(m.id) === demande || jour(m) === demande);
  if (trouves.length === 0) throw new Error(`Aucun match pour « ${demande} ». Matchs connus : ${matchs.map((m) => `${jour(m)} ${affiche(m)}`).join(' ; ')}`);
  return trouves;
}

async function trouverUn(choix) {
  const trouves = await trouver(choix);
  if (trouves.length > 1) throw new Error(`Plusieurs matchs ce jour-là, précise l'identifiant : ${trouves.map((m) => `${m.id} (${affiche(m)})`).join(', ')}`);
  return trouves[0];
}

async function match({ match: choix }) {
  return (await Promise.all((await trouver(choix)).map(decrireMatch))).join('\n\n');
}

async function decrireMatch(m) {
  const [exporte, physique] = await Promise.all([lire(`/api/matchs/${m.id}/export`), lire(`/api/matchs/${m.id}/physique`)]);
  return [
    exporte ?? await sansTimeline(m),
    ...(m.notes ? section('Remarques', [m.notes]) : []),
    ...section('Physique (fichier de la montre)', physique ? physique.parPeriode.map((p, i) => `- Période ${i + 1} : ${enChiffres(p)}`) : []),
  ].join('\n');
}

// Match sans compte rendu de la montre : pas d'export, seulement la fiche et le débrief.
async function sansTimeline(m) {
  const { debriefs, notes } = await lire(`/api/matchs/${m.id}`);
  return [
    `# ${affiche(m)}`, '', `- Date : ${m.date.replace('T', ' ')}`, '- Pas de timeline pour ce match', '',
    ...(m.bilan ? section('Notes d\'après-match', [m.bilan]) : []),
    ...section('Débrief', debriefs.map((d) => `- ${nomDuTheme(d.theme)} : ${d.constat}${d.a_travailler ? ` À travailler : ${d.a_travailler}` : ''}`)),
    ...section('Grille JAD', notes.map((n) => `- ${nomDuCritere(n.critere)} : ${note(n)}`)),
  ].join('\n');
}

async function theme({ theme: cle }) {
  if (!THEMES.some((t) => t.cle === cle)) return `Thème inconnu. Thèmes : ${THEMES.map((t) => t.cle).join(', ')}`;
  const [matchs, { debriefs, notes, conseils }] = await Promise.all([lire('/api/matchs'), lire('/api/debriefs')]);
  const parMatch = (liste, ecrire) => matchs.flatMap((m) => liste.filter((x) => x.match_id === m.id).map((x) => `- ${jour(m)}, ${affiche(m)} : ${ecrire(x)}`));
  const siens = (type) => conseils.filter((c) => c.theme === cle && c.type === type).map((c) => `- ${type === 'exercice' ? `n° ${c.id} : ` : ''}${c.texte}${c.fait ? ' (acquis)' : ''}`);
  return [
    `# ${nomDuTheme(cle)}`, '',
    ...CRITERES.filter((c) => c.theme === cle).flatMap((c) => section(c.nom, parMatch(notes.filter((n) => n.critere === c.cle), note))),
    ...section('Constats', parMatch(debriefs.filter((d) => d.theme === cle), (d) => [d.constat, d.a_travailler && `À travailler : ${d.a_travailler}`].filter(Boolean).join('\n  '))),
    ...section('Hors match', siens('constat')),
    ...section('Conseils', siens('conseil')),
    ...section('Exercices', siens('exercice')),
  ].join('\n');
}

async function ajouterNotes({ match: choix, texte }) {
  const m = await trouverUn(choix);
  const { bilan } = await ecrire('POST', `/api/matchs/${m.id}/ajouts`, { bilan: texte });
  return `Ajouté. Notes à chaud du ${jour(m)} (${affiche(m)}) :\n\n${bilan}`;
}

async function ajouterDebrief({ match: choix, ...debrief }) {
  const m = await trouverUn(choix);
  const garde = await ecrire('POST', `/api/matchs/${m.id}/ajouts`, debrief);
  return `Ajouté. ${nomDuTheme(garde.theme)}, ${jour(m)} (${affiche(m)}) :\n\n${garde.constat}${garde.a_travailler ? `\n\nÀ travailler : ${garde.a_travailler}` : ''}`;
}

async function noterCritere({ match: choix, critere, niveau, raison }) {
  const m = await trouverUn(choix);
  const rang = NIVEAUX.findIndex((n) => n.code === niveau) + 1;
  const avant = (await lire(`/api/matchs/${m.id}`)).notes.find((n) => n.critere === critere);
  const garde = await ecrire('PUT', `/api/matchs/${m.id}/notes/${critere}`, { niveau: rang, raison });
  return `Noté le ${jour(m)} (${affiche(m)}). ${nomDuCritere(critere)} : ${note(garde)}${avant ? `\nNote remplacée : ${note(avant)}` : ''}`;
}

async function exercice({ theme: cle, texte, acquis }) {
  if (acquis !== undefined) {
    const { texte: fait } = await ecrire('PUT', `/api/conseils/${acquis}`, { fait: true });
    return `Exercice acquis : ${fait}`;
  }
  const c = await ecrire('POST', '/api/conseils', { theme: cle, type: 'exercice', texte });
  return `Exercice n° ${c.id} ajouté dans ${nomDuTheme(c.theme)} : ${c.texte}`;
}

async function retenir({ texte, theme: cle }) {
  await ecrire('POST', '/api/enseignements', { texte, theme: cle });
  return `Retenu : ${texte}\nQwen en tiendra compte au prochain résumé de la saison.`;
}

const ACTIONS = {
  saison, match, theme, ajouter_notes: ajouterNotes, ajouter_debrief: ajouterDebrief, noter_critere: noterCritere, exercice, retenir,
};

export function appeler(nom, parametres) {
  if (!Object.hasOwn(ACTIONS, nom)) throw new Error(`Outil inconnu : ${nom}`);
  return ACTIONS[nom](parametres);
}
