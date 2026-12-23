// Où en est l'arbitre sur la grille JAD, et quoi travailler d'abord. Calculé sans modèle.
import { CRITERES } from './regles.js';

const MATCHS_RECENTS = 3;
const PRIORITES = 3;
const A_AMELIORER = 2; // point à améliorer, sur l'échelle 1 (manquement significatif) à 4 (point fort)

const moyenne = (liste) => liste.reduce((t, x) => t + x, 0) / liste.length;

// Notes d'un critère, du plus ancien match au plus récent.
function suivre(critere, matchs, notes) {
  return matchs.map((m) => ({ match: m.id, date: m.date, ...notes.find((n) => n.match_id === m.id && n.critere === critere) }))
    .filter((n) => n.niveau != null);
}

const moyenneRecente = (suivi) => moyenne(suivi.slice(-MATCHS_RECENTS).map((n) => n.niveau));

// Niveau actuel de chaque critère noté, d'après ses derniers matchs -> { cle: niveau }
export function situer(matchs, notes) {
  return Object.fromEntries(CRITERES.map((c) => [c.cle, suivre(c.cle, matchs, notes)])
    .filter(([, suivi]) => suivi.length > 0).map(([cle, suivi]) => [cle, Math.round(moyenneRecente(suivi))]));
}

const jourMois = (date) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

// Une seule raison : la dernière note faible qui en donne une, sinon le compte.
function raisonDe(suivi) {
  const faibles = suivi.filter((n) => n.niveau <= A_AMELIORER);
  const derniere = faibles.findLast((n) => n.raison);
  if (derniere) return `Le ${jourMois(derniere.date)} : ${derniere.raison}`;
  return `À améliorer sur ${faibles.length} des ${suivi.length} matchs notés.`;
}

// Les critères de la grille à travailler d'abord : les plus faibles sur les derniers matchs,
// trois au plus et un seul par thème, pour ne pas proposer deux fois les mêmes exercices.
//   { critere, theme, raison, exercices: [{ id, texte }] }, exercices du plus récent au plus ancien
export function prioriser({ matchs, notes, conseils }) {
  const faibles = CRITERES.map((c) => ({ ...c, suivi: suivre(c.cle, matchs, notes) }))
    .filter((c) => c.suivi.length >= MATCHS_RECENTS)
    .map((c) => ({ ...c, recente: moyenneRecente(c.suivi), ensemble: moyenne(c.suivi.map((n) => n.niveau)) }))
    .filter((c) => Math.round(c.recente) <= A_AMELIORER)
    .sort((a, b) => a.recente - b.recente || a.ensemble - b.ensemble || b.suivi.length - a.suivi.length);
  return faibles.filter((c, i) => faibles.findIndex((x) => x.theme === c.theme) === i).slice(0, PRIORITES)
    .map(({ cle, theme, suivi }) => ({
      critere: cle,
      theme,
      raison: raisonDe(suivi),
      exercices: conseils.filter((c) => c.theme === theme && c.type === 'exercice' && !c.fait)
        .sort((a, b) => b.id - a.id).map(({ id, texte }) => ({ id, texte })),
    }));
}
