// Ce que Qwen reçoit et ce qu'on accepte de sa réponse.
// Il réécrit des notes à partir de faits déjà calculés : il ne calcule rien, n'évalue rien
// et ne tranche rien. Ce qu'il renvoie reste un brouillon, relu avant d'être gardé.
import { decouperEnIdees } from './notes.js';
import { MOTIFS, THEMES, estUnTheme } from './regles.js';

const DEFINITIONS = {
  parole: 'discours, explications aux joueurs et aux bancs, voix, ton, assurance',
  discipline: 'cartons, contestations, tensions entre joueurs',
  placement: 'position sur le terrain, angle de vue, distance à l\'action',
  physique: 'souffle, courses, fatigue, échauffement',
  lecture: 'compréhension du jeu, fautes, mains, hors-jeu, concentration',
  sifflet: 'coups de sifflet et gestes',
  assistants: 'consignes aux assistants et travail avec eux',
  organisation: 'avant-match, feuille de match, matériel, montre, horaires, remplacements',
};

const CONSIGNES_DEBRIEF = `Tu mets au propre les notes qu'un arbitre de football écrit juste après son match. Tu réécris ses idées, tu n'en ajoutes aucune.

Thèmes :
${THEMES.map(({ cle }) => `- ${cle} : ${DEFINITIONS[cle]}`).join('\n')}

Consignes :
1. Les notes sont numérotées. Chaque note va dans un seul thème, sauf si elle parle de deux choses. N'en oublie aucune.
2. "notes" : les numéros des notes reprises dans ce thème.
3. "constat" : ce qui s'est passé, points forts compris. Phrases courtes, à la première personne, une idée par ligne. Corrige les fautes, garde le sens.
4. "a_travailler" : seulement ce que l'arbitre écrit vouloir changer. S'il ne l'écrit pas, laisse "".
5. N'invente ni minute, ni numéro, ni joueur, ni cause. Les faits du match servent seulement à préciser une idée déjà présente dans les notes.
6. Ne dis jamais si une décision était bonne ou mauvaise. Ne cite aucune règle du jeu.
7. Désigne les joueurs par leur numéro, jamais par un nom.

Exemple
Notes :
1. bcp de contestations du 8 jlui ai rien dit
2. j'etais cuit a la fin faut que je coure plus en semaine
Réponse : {"themes":[{"theme":"discipline","notes":[1],"constat":"Le n° 8 a beaucoup contesté et je ne lui ai rien dit.","a_travailler":""},{"theme":"physique","notes":[2],"constat":"J'étais épuisé à la fin.","a_travailler":"Courir plus en semaine."}]}`;

// Textes que l'arbitre a validés sur d'anciens matchs : sa façon de classer et d'écrire.
function rappelDesExemples(exemples) {
  if (exemples.length === 0) return '';
  const lignes = exemples.map((e) => `Note : ${e.note.replace(/\n/g, ' / ')}\nGardé : ${JSON.stringify({ theme: e.theme, constat: e.constat, a_travailler: e.a_travailler })}`);
  return `\n\nCe que cet arbitre a gardé sur d'anciens matchs. Imite sa façon de classer et d'écrire, ne reprends aucun fait :\n${lignes.join('\n')}`;
}

const FORMAT_DEBRIEF = {
  type: 'object',
  required: ['themes'],
  properties: {
    themes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['theme', 'notes', 'constat', 'a_travailler'],
        properties: { theme: { type: 'string', enum: THEMES.map((t) => t.cle) }, notes: { type: 'array', items: { type: 'integer' } }, constat: { type: 'string' }, a_travailler: { type: 'string' } },
      },
    },
  },
};

const CONSIGNES_RAPPORT = `Tu rédiges le brouillon d'un rapport d'arbitre de football, à partir de ce que l'arbitre a noté. Le rapport sera lu par une commission de discipline.

Consignes :
1. Première personne, au passé, phrases courtes et neutres. Corrige les fautes, garde le sens.
2. Suis l'ordre : minute et endroit, situation de jeu, geste du joueur, décision, réaction du joueur, reprise du jeu.
3. N'écris que ce que l'arbitre a noté ou ce qui figure dans les faits du match. N'invente rien.
4. Si l'endroit, le geste, la réaction du joueur ou la reprise du jeu n'est pas noté, écris à sa place [à préciser : ce qui manque].
5. Ne cite aucun article ni aucune règle, ne propose aucune sanction, ne donne pas ton avis.
6. Désigne les joueurs par leur numéro et leur équipe, les autres personnes par leur rôle, jamais par un nom.
7. Réponds avec le texte du rapport seul, sans titre ni formule de politesse.`;

const CONSIGNES_BILAN = `Tu fais le point sur la saison d'un arbitre de football, à partir d'observations déjà calculées. Il te lit pour préparer son prochain match. Ses notes suivent la grille d'observation : PF point fort, QA qualité acquise, PA point à améliorer, MS manquement significatif.

Consignes :
1. "progres" : ce qui va mieux ou qui est acquis, en 1 à 3 phrases.
2. "freins" : ce qui revient et le gêne, en 2 à 4 phrases. Appuie-toi sur les chiffres et sur ses constats. Si deux observations semblent liées, dis-le comme une hypothèse ("peut-être").
3. "priorites" : 2 ou 3 pistes à travailler d'abord, choisies dans la liste numérotée. "piste" est son numéro, "pourquoi" dit en une phrase courte à quoi elle répond.
4. Tiens compte de ce qu'il a déjà compris, sans le recopier. Si une observation récente le contredit, dis-le. Les réponses de Claude sont des avis, pas des faits : les observations passent avant.
5. N'utilise que ce qui est fourni. N'ajoute aucun chiffre, aucun conseil, aucune règle du jeu.
6. Vouvoie-le, avec des mots de tous les jours. Pas de compliment ni de morale.`;

const FORMAT_BILAN = {
  type: 'object',
  required: ['progres', 'freins', 'priorites'],
  properties: {
    progres: { type: 'string' },
    freins: { type: 'string' },
    priorites: {
      type: 'array',
      items: { type: 'object', required: ['piste', 'pourquoi'], properties: { piste: { type: 'integer' }, pourquoi: { type: 'string' } } },
    },
  },
};

const PRIORITES_MAX = 3;
const CONSTAT_MAX = 400;
const SENS = { progres: 'en progrès', acquis: 'acquis', frein: 'à travailler', recul: 'en recul', fait: 'à savoir' };

const enListe = (lignes) => lignes.map((l) => `- ${l}`).join('\n');
const numeroter = (lignes) => lignes.map((l, i) => `${i + 1}. ${l}`).join('\n');

const nomEquipe = (m, eq) => (eq === 0 ? m.nom_dom || m.equipe_dom : m.nom_ext || m.equipe_ext);
const CARTONS = { J: 'carton jaune', R: 'carton rouge', B: 'carton blanc' };

// Une ligne de la timeline en une phrase : "78', carton rouge, n° 7 de Arsac, Faute grossière".
export function decrire(m, ligne) {
  const quoi = { but: 'but', carton: CARTONS[ligne.couleur], remplacement: 'remplacement', blessure: 'blessure' }[ligne.type];
  if (!quoi) return null;
  const qui = `${ligne.num == null ? 'numéro non noté' : `n° ${ligne.num}`}, équipe ${nomEquipe(m, ligne.eq)}`;
  const motif = ligne.type === 'carton' && ligne.motif ? MOTIFS[ligne.motif] : null;
  return [ligne.min, quoi, qui, motif, ligne.type === 'but' && ligne.score ? `score ${ligne.score}` : null].filter(Boolean).join(', ');
}

function faitsPhysiques({ total, parPeriode }) {
  const km = (metres) => `${(metres / 1000).toFixed(1).replace('.', ',')} km`;
  const periodes = parPeriode.map((p, i) => `période ${i + 1} : ${km(p.distance)}, ${p.hauteIntensite} m à haute intensité`);
  return `Physique de l'arbitre : ${km(total.distance)} ; ${periodes.join(' ; ')}`;
}

function entete(m, score) {
  const affiche = `${nomEquipe(m, 0)} - ${nomEquipe(m, 1)}`;
  return score ? `${affiche}, score final ${score.join('-')}` : affiche;
}

export function demandeDebrief({ match, score, timeline = [], physique, exemples = [] }) {
  const cartonsEtButs = timeline.filter((l) => l.type === 'carton' || l.type === 'but').map((l) => decrire(match, l));
  const faits = [entete(match, score), ...cartonsEtButs, physique && faitsPhysiques(physique)].filter(Boolean);
  const idees = decouperEnIdees(match.bilan);
  return {
    consignes: CONSIGNES_DEBRIEF + rappelDesExemples(exemples),
    format: FORMAT_DEBRIEF,
    idees,
    source: [...faits, ...idees].join('\n'),
    texte: `Faits du match :\n${enListe(faits)}\n\nNotes :\n${numeroter(idees)}\n\nRéponds en JSON.`,
  };
}

// `modele` : dernier rapport que l'arbitre a corrigé lui-même, pour le ton.
export function demandeRapport({ match, score, evenement, faits, modele }) {
  const connus = [entete(match, score), evenement].filter(Boolean);
  const ton = modele ? `\n\nRapport déjà corrigé par cet arbitre. Imite son ton, ne reprends aucun fait :\n${modele}` : '';
  return {
    consignes: CONSIGNES_RAPPORT + ton,
    source: [...connus, faits].join('\n'),
    texte: `Faits du match :\n${enListe(connus)}\n\nCe que l'arbitre a noté :\n${faits}\n\nRapport :`,
  };
}

// Nombres du brouillon absents de ce que Qwen a reçu : minute ou numéro sans doute inventé.
export function nombresInconnus(brouillon, source) {
  const connus = new Set(source.match(/\d+/g));
  return [...new Set(brouillon.match(/\d+/g))].filter((n) => !connus.has(n));
}

const texteDe = (valeur) => (typeof valeur === 'string' ? valeur.trim() : '');

// Première accolade ouverte -> dernière fermée : tolère du texte autour du JSON.
function lireJson(reponse) {
  try {
    return JSON.parse(reponse.slice(reponse.indexOf('{'), reponse.lastIndexOf('}') + 1));
  } catch {
    throw new Error('réponse de Qwen illisible, relancez');
  }
}

// Réponse de Qwen -> [{ n, theme, notes, constat, a_travailler, aVerifier }], dans l'ordre des
// thèmes. `notes` : les mots de l'arbitre dont vient le texte. Une note que Qwen n'a rangée
// nulle part est rendue telle quelle, sans thème : c'est l'arbitre qui la classe.
export function lireDebrief(reponse, { source, idees }) {
  const recus = lireJson(reponse).themes;
  if (!Array.isArray(recus)) throw new Error('réponse de Qwen illisible, relancez');
  const parTheme = new Map();
  for (const r of recus) {
    if (!estUnTheme(r?.theme) || (!texteDe(r.constat) && !texteDe(r.a_travailler))) continue;
    const lu = parTheme.get(r.theme) ?? { constat: [], a_travailler: [], notes: new Set() };
    for (const cle of ['constat', 'a_travailler']) if (texteDe(r[cle])) lu[cle].push(texteDe(r[cle]));
    for (const i of Array.isArray(r.notes) ? r.notes : []) if (idees[i - 1]) lu.notes.add(i);
    parTheme.set(r.theme, lu);
  }
  const ranges = THEMES.filter(({ cle }) => parTheme.has(cle)).map(({ cle }) => {
    const lu = parTheme.get(cle);
    const [constat, aTravailler] = [lu.constat.join('\n'), lu.a_travailler.join('\n')];
    return {
      theme: cle, notes: [...lu.notes].sort((a, b) => a - b).map((i) => idees[i - 1]),
      constat, a_travailler: aTravailler, aVerifier: nombresInconnus(`${constat} ${aTravailler}`, source),
    };
  });
  const reprises = new Set([...parTheme.values()].flatMap((lu) => [...lu.notes]));
  const oubliees = idees.filter((_, i) => !reprises.has(i + 1))
    .map((idee) => ({ theme: null, notes: [idee], constat: idee, a_travailler: '', aVerifier: [] }));
  return [...ranges, ...oubliees].map((p, n) => ({ n, ...p }));
}

export function demandeBilan({ observations, constats, pistes, enseignements = [], echanges = [] }) {
  const nomDuTheme = (cle) => THEMES.find((t) => t.cle === cle).nom;
  const blocs = [
    ['Observations', enListe(observations.map((o) => `${o.titre} (${SENS[o.sens]}) : ${o.texte}`))],
    ['Ses derniers constats', enListe(constats.map((c) => `${nomDuTheme(c.theme)} : ${c.constat.replace(/\n/g, ' ; ').slice(0, CONSTAT_MAX)}`))],
    ['Ce qu\'il a déjà compris de son arbitrage', enListe(enseignements.map((e) => (e.theme ? `${nomDuTheme(e.theme)} : ${e.texte}` : e.texte)))],
    ['Ses derniers échanges avec Claude', enListe(echanges.map((e) => `${e.question} / Réponse : ${e.reponse}`.replace(/\n+/g, ' ')))],
    ['Pistes', numeroter(pistes.map((p) => `${nomDuTheme(p.theme)} : ${p.texte}`))],
  ].filter(([, contenu]) => contenu);
  return {
    consignes: CONSIGNES_BILAN,
    format: FORMAT_BILAN,
    pistes,
    source: [...observations.map((o) => `${o.titre} ${o.texte}`), ...constats.map((c) => c.constat), ...pistes.map((p) => p.texte), ...enseignements.map((e) => e.texte), ...echanges.map((e) => `${e.question} ${e.reponse}`)].join('\n'),
    texte: `${blocs.map(([titre, contenu]) => `${titre} :\n${contenu}`).join('\n\n')}\n\nRéponds en JSON.`,
  };
}

// Les priorités renvoient aux pistes de l'arbitre : leur texte vient de Tempo, pas de Qwen.
export function lireBilan(reponse, { source, pistes }) {
  const recu = lireJson(reponse);
  const [progres, freins] = [texteDe(recu.progres), texteDe(recu.freins)];
  if (!progres && !freins) throw new Error('réponse de Qwen illisible, relancez');
  const choisies = new Map((Array.isArray(recu.priorites) ? recu.priorites : [])
    .filter((p) => pistes[p?.piste - 1]).map((p) => [p.piste, texteDe(p.pourquoi)]));
  const priorites = [...choisies].slice(0, PRIORITES_MAX).map(([i, pourquoi]) => ({ ...pistes[i - 1], pourquoi }));
  return { progres, freins, priorites, aVerifier: nombresInconnus([progres, freins, ...priorites.map((p) => p.pourquoi)].join(' '), source) };
}

export function lireRapport(reponse, { source }) {
  const texte = reponse.replace(/^\s*(rapport\s*:)/i, '').trim();
  if (!texte) throw new Error('réponse de Qwen vide, relancez');
  return { texte, aVerifier: nombresInconnus(texte, source) };
}
