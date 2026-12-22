// Ce que Qwen reçoit et ce qu'on accepte de sa réponse.
// Il réécrit des notes à partir de faits déjà calculés : il ne calcule rien, n'évalue rien
// et ne tranche rien. Ce qu'il renvoie reste un brouillon, relu avant d'être gardé.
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
1. Chaque idée des notes va dans un seul thème. Ne renvoie que les thèmes dont les notes parlent, sans oublier une idée.
2. "constat" : ce qui s'est passé, points forts compris. Phrases courtes, à la première personne, une idée par ligne. Corrige les fautes, garde le sens.
3. "a_travailler" : seulement ce que l'arbitre écrit vouloir changer. S'il ne l'écrit pas, laisse "".
4. N'invente ni minute, ni numéro, ni joueur, ni cause. Les faits du match servent seulement à préciser une idée déjà présente dans les notes.
5. Ne dis jamais si une décision était bonne ou mauvaise. Ne cite aucune règle du jeu.
6. Désigne les joueurs par leur numéro, jamais par un nom.

Exemple
Notes : bcp de contestations du 8 jlui ai rien dit, et j'etais cuit a la fin faut que je coure plus en semaine
Réponse : {"themes":[{"theme":"discipline","constat":"Le n° 8 a beaucoup contesté et je ne lui ai rien dit.","a_travailler":""},{"theme":"physique","constat":"J'étais épuisé à la fin.","a_travailler":"Courir plus en semaine."}]}`;

const FORMAT_DEBRIEF = {
  type: 'object',
  required: ['themes'],
  properties: {
    themes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['theme', 'constat', 'a_travailler'],
        properties: { theme: { type: 'string', enum: THEMES.map((t) => t.cle) }, constat: { type: 'string' }, a_travailler: { type: 'string' } },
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

export function demandeDebrief({ match, score, timeline = [], physique }) {
  const cartonsEtButs = timeline.filter((l) => l.type === 'carton' || l.type === 'but').map((l) => decrire(match, l));
  const faits = [entete(match, score), ...cartonsEtButs, physique && faitsPhysiques(physique)].filter(Boolean);
  return {
    consignes: CONSIGNES_DEBRIEF,
    format: FORMAT_DEBRIEF,
    texte: `Faits du match :\n${faits.map((f) => `- ${f}`).join('\n')}\n\nNotes :\n${match.bilan}\n\nRéponds en JSON.`,
  };
}

export function demandeRapport({ match, score, evenement, faits }) {
  const connus = [entete(match, score), evenement].filter(Boolean);
  return {
    consignes: CONSIGNES_RAPPORT,
    texte: `Faits du match :\n${connus.map((f) => `- ${f}`).join('\n')}\n\nCe que l'arbitre a noté :\n${faits}\n\nRapport :`,
  };
}

// Nombres du brouillon absents de ce que Qwen a reçu : minute ou numéro sans doute inventé.
export function nombresInconnus(brouillon, source) {
  const connus = new Set(source.match(/\d+/g));
  return [...new Set(brouillon.match(/\d+/g))].filter((n) => !connus.has(n));
}

const texteDe = (valeur) => (typeof valeur === 'string' ? valeur.trim() : '');

// Réponse de Qwen -> [{ theme, constat, a_travailler, aVerifier }], dans l'ordre des thèmes.
// Tolère du texte autour du JSON et un thème rendu en plusieurs fois.
export function lireDebrief(reponse, source) {
  let recus;
  try {
    recus = JSON.parse(reponse.slice(reponse.indexOf('{'), reponse.lastIndexOf('}') + 1)).themes;
  } catch {
    recus = null;
  }
  if (!Array.isArray(recus)) throw new Error('réponse de Qwen illisible, relancez');
  const parTheme = new Map();
  for (const r of recus) {
    if (!estUnTheme(r?.theme)) continue;
    const lu = parTheme.get(r.theme) ?? { constat: [], a_travailler: [] };
    for (const cle of ['constat', 'a_travailler']) if (texteDe(r[cle])) lu[cle].push(texteDe(r[cle]));
    parTheme.set(r.theme, lu);
  }
  return THEMES.map(({ cle }) => ({ cle, lu: parTheme.get(cle) }))
    .filter(({ lu }) => lu && (lu.constat.length > 0 || lu.a_travailler.length > 0))
    .map(({ cle, lu }) => {
      const [constat, aTravailler] = [lu.constat.join('\n'), lu.a_travailler.join('\n')];
      return { theme: cle, constat, a_travailler: aTravailler, aVerifier: nombresInconnus(`${constat} ${aTravailler}`, source) };
    });
}

export function lireRapport(reponse, source) {
  const texte = reponse.replace(/^\s*(rapport\s*:)/i, '').trim();
  if (!texte) throw new Error('réponse de Qwen vide, relancez');
  return { texte, aVerifier: nombresInconnus(texte, source) };
}
