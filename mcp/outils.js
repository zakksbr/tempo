// Les trois outils donnés à Claude. Chacun rend un texte Markdown composé à partir de l'API.
import { CRITERES, NIVEAUX, RESSENTIS, THEMES } from '../server/src/regles.js';

const DELAI_MS = 20000;
const LECTURE = { readOnlyHint: true, openWorldHint: false };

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
    inputSchema: {
      type: 'object',
      properties: { match: { type: 'string', description: 'Date du match (AAAA-MM-JJ) ou son identifiant' } },
      required: ['match'],
      additionalProperties: false,
    },
    annotations: LECTURE,
  },
  {
    name: 'theme',
    title: 'Un thème',
    description: `Un thème sur toute la saison : notes de la grille, constats match par match, conseils et exercices. Thèmes : ${THEMES.map((t) => `${t.cle} (${t.nom})`).join(', ')}.`,
    inputSchema: {
      type: 'object',
      properties: { theme: { type: 'string', enum: THEMES.map((t) => t.cle) } },
      required: ['theme'],
      additionalProperties: false,
    },
    annotations: LECTURE,
  },
];

async function lire(chemin) {
  const adresse = (process.env.TEMPO_ADRESSE ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(adresse)) throw new Error('L\'adresse de Tempo n\'est pas réglée dans l\'extension.');
  let r;
  try {
    r = await fetch(adresse + chemin, { signal: AbortSignal.timeout(DELAI_MS) });
  } catch {
    throw new Error('Tempo ne répond pas. Tailscale est-il actif sur le Mac ?');
  }
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Tempo a répondu par une erreur ${r.status}.`);
  return r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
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
  const [matchs, suivi, progres] = await Promise.all([lire('/api/matchs'), lire('/api/debriefs'), lire('/api/progres')]);
  if (!suivi?.niveaux || !progres) throw new Error('Le serveur de Tempo n\'est pas à jour.');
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
  ].join('\n');
}

async function match({ match: choix }) {
  const matchs = await lire('/api/matchs');
  const demande = String(choix ?? '').trim();
  const trouves = matchs.filter((m) => String(m.id) === demande || jour(m) === demande);
  if (trouves.length === 0) return `Aucun match pour « ${demande} ». Matchs connus : ${matchs.map((m) => `${jour(m)} ${affiche(m)}`).join(' ; ')}`;
  return (await Promise.all(trouves.map(decrireMatch))).join('\n\n');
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
  const siens = (type) => conseils.filter((c) => c.theme === cle && c.type === type).map((c) => `- ${c.texte}${c.fait ? ' (acquis)' : ''}`);
  return [
    `# ${nomDuTheme(cle)}`, '',
    ...CRITERES.filter((c) => c.theme === cle).flatMap((c) => section(c.nom, parMatch(notes.filter((n) => n.critere === c.cle), note))),
    ...section('Constats', parMatch(debriefs.filter((d) => d.theme === cle), (d) => [d.constat, d.a_travailler && `À travailler : ${d.a_travailler}`].filter(Boolean).join('\n  '))),
    ...section('Hors match', siens('constat')),
    ...section('Conseils', siens('conseil')),
    ...section('Exercices', siens('exercice')),
  ].join('\n');
}

const ACTIONS = { saison, match, theme };

export function appeler(nom, parametres) {
  if (!Object.hasOwn(ACTIONS, nom)) throw new Error(`Outil inconnu : ${nom}`);
  return ACTIONS[nom](parametres);
}
