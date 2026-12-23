// Ce qui ressort de la saison, calculé sans modèle : chaque observation donne sa phrase,
// ses chiffres et les matchs qui la justifient. Rien n'est affirmé sans assez de matchs.
//
// Observation : { cle, sens, titre, texte, matchs: [id], theme? }
//   sens : 'progres', 'acquis', 'frein', 'recul' ou 'fait'
import { CRITERES, MOTIFS, NIVEAUX } from './regles.js';

const MATCHS_RECENTS = 3;
const ECART_NET = 0.6;        // sur l'échelle 1 (manquement significatif) à 4 (point fort)
const BAISSE_NETTE = 0.3;     // part de course à haute intensité perdue en 2e mi-temps
const MATCHS_AVEC_CARTONS = 5;
const DERNIERS_MATCHS = 5;
const PRIORITES = 3;

const moyenne = (liste) => liste.reduce((t, x) => t + x, 0) / liste.length;
const pourcent = (part) => `${Math.round(part * 100)} %`;
const decimale = (n) => n.toFixed(1).replace('.', ',').replace(',0', '');
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// ---- Grille JAD ----

const A_AMELIORER = 2;
const codeDe = (niveau) => NIVEAUX[niveau - 1].code;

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

function observerCritere({ cle, nom, theme }, suivi) {
  if (suivi.length < MATCHS_RECENTS) return null;
  const dernieres = suivi.slice(-MATCHS_RECENTS);
  const avant = suivi.slice(-2 * MATCHS_RECENTS, -MATCHS_RECENTS);
  const ecart = avant.length > 1 ? moyenneRecente(suivi) - moyenne(avant.map((n) => n.niveau)) : 0;
  const faibles = suivi.filter((n) => n.niveau <= A_AMELIORER);
  const codes = `Du plus ancien au plus récent : ${suivi.map((n) => codeDe(n.niveau)).join(', ')}.`;
  const observation = (sens, liste) => ({ cle: `critere-${cle}`, theme, sens, titre: nom, texte: codes, matchs: liste.map((n) => n.match) });
  if (ecart >= ECART_NET) return observation('progres', suivi);
  if (ecart <= -ECART_NET) return observation('recul', suivi);
  if (dernieres.filter((n) => n.niveau <= A_AMELIORER).length >= 2) return observation('frein', faibles);
  if (dernieres.every((n) => n.niveau > A_AMELIORER)) return observation('acquis', dernieres);
  return null;
}

const observerLaGrille = (matchs, notes) => CRITERES.map((c) => observerCritere(c, suivre(c.cle, matchs, notes)));

// ---- Fichiers Garmin ----

const enDeuxMiTemps = (suivis) => suivis.filter((s) => s.parPeriode.length >= 2);

// Part de course à haute intensité perdue en 2e mi-temps, ou null si elle n'est pas nette
// ou si moins de deux matchs permettent de le dire.
function baisseEn2eMiTemps(suivis) {
  const complets = enDeuxMiTemps(suivis);
  const cumul = (periode) => complets.reduce((t, s) => t + s.parPeriode[periode].hauteIntensite, 0);
  if (complets.filter((s) => s.parPeriode[0].hauteIntensite > 0).length < 2) return null;
  const perdue = 1 - cumul(1) / cumul(0);
  return perdue >= BAISSE_NETTE ? perdue : null;
}

function observerLePhysique(suivis) {
  const complets = enDeuxMiTemps(suivis);
  if (complets.length < 2) return [];
  const observations = [];

  const perdue = baisseEn2eMiTemps(suivis);
  if (perdue) {
    const details = complets.map(({ parPeriode: [un, deux] }) => `${un.hauteIntensite} puis ${deux.hauteIntensite} m`).join(', ');
    observations.push({
      cle: 'physique-baisse', theme: 'physique', sens: 'frein', titre: 'Baisse en 2e mi-temps', matchs: complets.map((s) => s.match),
      texte: `${pourcent(perdue)} de course en moins au-dessus de 18 km/h, sur ${pluriel(complets.length, 'match')} avec la montre : ${details}.`,
    });
  }
  const cardios = complets.filter(({ parPeriode: [un, deux] }) => un.fcMoyenne && deux.fcMoyenne);
  if (cardios.length >= 2) {
    const [un, deux] = [0, 1].map((i) => Math.round(moyenne(cardios.map((s) => s.parPeriode[i].fcMoyenne))));
    observations.push({
      cle: 'physique-cardio', theme: 'physique', sens: 'fait', titre: 'Cardio', matchs: cardios.map((s) => s.match),
      texte: `${un} battements par minute en 1re mi-temps, ${deux} en 2e, en moyenne sur ${pluriel(cardios.length, 'match')}.`,
    });
  }
  const couloirs = complets.filter((s) => s.total.couloirCentral != null);
  if (couloirs.length >= 2) {
    observations.push({
      cle: 'placement-couloir', theme: 'placement', sens: 'fait', titre: 'Couloir central', matchs: couloirs.map((s) => s.match),
      texte: `${Math.round(moyenne(couloirs.map((s) => s.total.couloirCentral)))} % du temps dans le tiers central du terrain, en moyenne sur ${pluriel(couloirs.length, 'match')}.`,
    });
  }
  return observations;
}

// ---- Cartons ----

const minuteDe = (e) => Number.parseInt(e.min, 10);

function observerLesCartons(journaux) {
  if (journaux.length < MATCHS_AVEC_CARTONS) return [];
  const cartons = journaux.flatMap((j) => j.journal.filter((e) => e.type === 'carton').map((e) => ({ ...e, match: j.match, mitemps: j.duree })));
  if (cartons.length === 0) return [];
  const parCouleur = ['J', 'R', 'B'].map((c) => cartons.filter((e) => e.c === c).length);
  const [jaunes, rouges, blancs] = parCouleur;
  const avecUn = (liste) => [...new Set(liste.map((e) => e.match))];
  const observations = [{
    cle: 'cartons', theme: 'discipline', sens: 'fait', titre: 'Cartons', matchs: avecUn(cartons),
    texte: `${decimale(cartons.length / journaux.length)} par match en moyenne sur ${journaux.length} matchs : ${pluriel(jaunes, 'jaune')}, ${pluriel(rouges, 'rouge')}, ${pluriel(blancs, 'blanc')}.`,
  }];
  const dates = cartons.filter((e) => Number.isFinite(minuteDe(e)));
  const enDeuxieme = dates.filter((e) => minuteDe(e) > e.mitemps);
  if (dates.length >= 6 && enDeuxieme.length / dates.length >= 0.6) {
    observations.push({
      cle: 'cartons-moment', theme: 'discipline', sens: 'fait', titre: 'Moment des cartons', matchs: avecUn(enDeuxieme),
      texte: `${enDeuxieme.length} cartons sur ${dates.length} en 2e mi-temps.`,
    });
  }
  const motifs = Map.groupBy(cartons.filter((e) => MOTIFS[e.motif]), (e) => e.motif);
  const [frequent] = [...motifs.entries()].sort((a, b) => b[1].length - a[1].length);
  if (frequent?.[1].length >= 3) {
    observations.push({
      cle: 'cartons-motif', theme: 'discipline', sens: 'fait', titre: 'Motif le plus fréquent', matchs: avecUn(frequent[1]),
      texte: `${MOTIFS[frequent[0]]}, ${frequent[1].length} fois sur ${[...motifs.values()].flat().length} motifs notés.`,
    });
  }
  return observations;
}

// ---- Suivi ----

function observerLeSuivi(matchs, debriefs, conseils) {
  const observations = [];
  const sans = matchs.slice(-DERNIERS_MATCHS).filter((m) => !debriefs.some((d) => d.match_id === m.id));
  if (sans.length > 0) {
    observations.push({
      cle: 'suivi-debriefs', sens: 'fait', titre: 'Débriefs à faire', matchs: sans.map((m) => m.id),
      texte: `${sans.length} des ${Math.min(DERNIERS_MATCHS, matchs.length)} derniers matchs ${sans.length > 1 ? 'n\'ont' : 'n\'a'} pas de débrief.`,
    });
  }
  const exercices = conseils.filter((c) => c.type === 'exercice');
  const faits = exercices.filter((c) => c.fait).length;
  if (exercices.length > 0) {
    observations.push({
      cle: 'suivi-exercices', sens: 'fait', titre: 'Exercices', matchs: [],
      texte: `${faits === 0 ? 'Aucun coché' : `${pluriel(faits, 'coché')}`} sur ${exercices.length} notés.`,
    });
  }
  return observations;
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

// `matchs` : matchs passés, du plus ancien au plus récent.
export function observer({ matchs, debriefs, notes, conseils, suivis, journaux }) {
  return [
    ...observerLaGrille(matchs, notes),
    ...observerLePhysique(suivis),
    ...observerLesCartons(journaux),
    ...observerLeSuivi(matchs, debriefs, conseils),
  ].filter(Boolean);
}
