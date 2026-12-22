// Ce qui ressort de la saison, calculé sans modèle : chaque observation donne sa phrase,
// ses chiffres et les matchs qui la justifient. Rien n'est affirmé sans assez de matchs.
//
// Observation : { cle, sens, titre, texte, matchs: [id], theme? }
//   sens : 'progres', 'acquis', 'frein', 'recul' ou 'fait'
import { MOTIFS, THEMES } from './regles.js';

const MATCHS_RECENTS = 3;
const ECART_NET = 0.6;        // sur l'échelle 1 (à corriger) à 3 (point fort)
const BAISSE_NETTE = 0.3;     // part de course à haute intensité perdue en 2e mi-temps
const MATCHS_AVEC_CARTONS = 5;
const DERNIERS_MATCHS = 5;

const moyenne = (liste) => liste.reduce((t, x) => t + x, 0) / liste.length;
const pourcent = (part) => `${Math.round(part * 100)} %`;
const decimale = (n) => n.toFixed(1).replace('.', ',').replace(',0', '');
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// ---- Thèmes des débriefs ----

function observerTheme({ cle, nom }, evaluations) {
  if (evaluations.length < MATCHS_RECENTS) return null;
  const recents = evaluations.slice(-MATCHS_RECENTS);
  const avant = evaluations.slice(-2 * MATCHS_RECENTS, -MATCHS_RECENTS);
  const ecart = avant.length > 1 ? moyenne(recents.map((e) => e.valeur)) - moyenne(avant.map((e) => e.valeur)) : 0;
  const aCorriger = recents.filter((e) => e.valeur === 1).length;
  const observation = (sens, texte, matchs) => ({ cle: `theme-${cle}`, theme: cle, sens, titre: nom, texte, matchs: matchs.map((e) => e.match) });

  if (ecart >= ECART_NET) return observation('progres', `Mieux évalué sur les ${MATCHS_RECENTS} derniers matchs que sur les ${avant.length} d'avant.`, [...avant, ...recents]);
  if (ecart <= -ECART_NET) return observation('recul', `Moins bien évalué sur les ${MATCHS_RECENTS} derniers matchs que sur les ${avant.length} d'avant.`, [...avant, ...recents]);
  if (aCorriger >= 2) {
    const total = evaluations.filter((e) => e.valeur === 1);
    return observation('frein', `« À corriger » sur ${aCorriger} des ${MATCHS_RECENTS} derniers matchs évalués, ${total.length} fois sur ${evaluations.length} depuis le début.`, total);
  }
  const deuxDerniers = evaluations.slice(-2);
  if (deuxDerniers.every((e) => e.valeur === 3)) return observation('acquis', 'Point fort sur les 2 derniers matchs évalués.', deuxDerniers);
  return null;
}

function observerLesThemes(matchs, debriefs) {
  return THEMES.map((theme) => observerTheme(theme, matchs
    .map((m) => ({ match: m.id, valeur: debriefs.find((d) => d.match_id === m.id && d.theme === theme.cle)?.evaluation }))
    .filter((e) => e.valeur != null)));
}

// ---- Fichiers Garmin ----

function observerLePhysique(suivis) {
  const complets = suivis.filter((s) => s.parPeriode.length >= 2);
  if (complets.length < 2) return [];
  const observations = [];

  const cumul = (periode) => complets.reduce((t, s) => t + s.parPeriode[periode].hauteIntensite, 0);
  const [enPremiere, enDeuxieme] = [cumul(0), cumul(1)];
  const intenses = complets.filter((s) => s.parPeriode[0].hauteIntensite > 0);
  if (intenses.length >= 2 && 1 - enDeuxieme / enPremiere >= BAISSE_NETTE) {
    const details = complets.map(({ parPeriode: [un, deux] }) => `${un.hauteIntensite} puis ${deux.hauteIntensite} m`).join(', ');
    observations.push({
      cle: 'physique-baisse', theme: 'physique', sens: 'frein', titre: 'Baisse en 2e mi-temps', matchs: complets.map((s) => s.match),
      texte: `${pourcent(1 - enDeuxieme / enPremiere)} de course en moins au-dessus de 18 km/h, sur ${pluriel(complets.length, 'match')} avec la montre : ${details}.`,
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

// `matchs` : matchs passés, du plus ancien au plus récent.
export function observer({ matchs, debriefs, conseils, suivis, journaux }) {
  return [
    ...observerLesThemes(matchs, debriefs),
    ...observerLePhysique(suivis),
    ...observerLesCartons(journaux),
    ...observerLeSuivi(matchs, debriefs, conseils),
  ].filter(Boolean);
}
