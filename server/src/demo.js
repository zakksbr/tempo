// Démonstration : une saison inventée, dans une base en mémoire. Aucun club, match ou débrief
// n'est réel. Les dates suivent le jour, pour qu'il y ait toujours un match à venir.
import { ouvrirBase } from './base.js';
import { creerApp } from './app.js';
import { aujourdhui, horodatage, versLocal } from './dates.js';
import { ARBITRE, CARTES, CONSEILS, DEBRIEFS, ECHEANCES, FICHES, MATCHS, QUESTIONS } from './demo-contenu.js';

const JOUR_MS = 24 * 3600 * 1000;
const MI_TEMPS_S = 45 * 60;
const PAUSE_S = 15 * 60;
const STADE = { lat: 46.5, lon: 2.5 }; // centre du terrain, en pleine campagne
const TERRAIN = { x: 0, y: 0, angle: 90, longueur: 105, largeur: 68 };
const METRES_PAR_DEGRE = 111_195;

const dansJours = (n) => new Date(Date.parse(aujourdhui()) + n * JOUR_MS).toISOString().slice(0, 10);

// Le prochain samedi, après aujourd'hui, à `semaine` semaines près.
function samedi(semaine) {
  const jour = new Date(Date.parse(aujourdhui())).getUTCDay(); // 0 : dimanche
  return dansJours(7 - ((jour + 1) % 7) + 7 * semaine);
}

// Hasard toujours identique : la démonstration est la même à chaque ouverture.
function hasard(graine) {
  let a = graine;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Course d'un arbitre sur sa diagonale : il vise le jeu, qui change d'endroit, et il accélère
// quand il est loin. Un point toutes les deux secondes, au format de gps.js.
function courir(periodes, graine) {
  const tirer = hasard(graine);
  const points = [];
  let [x, y, d, fc] = [0, 0, 0, 120];
  for (const { debut, fin } of periodes) {
    let jeu = { x: 0, jusqua: 0 };
    for (let t = debut; t <= fin; t += 2) {
      if (t >= jeu.jusqua) jeu = { x: (tirer() - 0.5) * 84, jusqua: t + 6 + tirer() * 26, ecart: (tirer() - 0.5) * 22 };
      const cible = { x: jeu.x, y: jeu.x * -0.42 + jeu.ecart };
      const loin = Math.hypot(cible.x - x, cible.y - y);
      const v = Math.min(loin / 2, loin > 34 ? 5 + tirer() * 2 : loin > 14 ? 2.6 + tirer() * 1.4 : 0.6 + tirer());
      if (loin > 0.1) {
        x += ((cible.x - x) / loin) * v * 2;
        y += ((cible.y - y) / loin) * v * 2;
      }
      d += v * 2;
      fc += (Math.min(188, 132 + v * 10) - fc) * 0.06;
      points.push({
        t, v, d, fc: Math.round(fc),
        lat: STADE.lat + x / METRES_PAR_DEGRE,
        lon: STADE.lon + y / (METRES_PAR_DEGRE * Math.cos((STADE.lat * Math.PI) / 180)),
      });
    }
  }
  return points;
}

function periodesDe(debut, additionnel) {
  const finPremiere = debut + MI_TEMPS_S + additionnel[0] * 60;
  const reprise = finPremiere + PAUSE_S;
  return [
    { type: 0, depart: 0, duree: 45, debut, fin: finPremiere, arrets: additionnel[0] * 60 - 15, ta: additionnel[0] },
    { type: 1, depart: 45, duree: 45, debut: reprise, fin: reprise + MI_TEMPS_S + additionnel[1] * 60, arrets: additionnel[1] * 60 - 20, ta: additionnel[1] },
  ];
}

// Événement écrit [type, minute, équipe, numéro, reste] -> journal de la montre.
function journalDe(evenements, periodes) {
  return evenements.map(([type, min, eq, num, reste = {}], i) => {
    const periode = periodes[min > 45 ? 1 : 0];
    return { id: i + 1, type, eq, num, min: String(min), ts: periode.debut + (min - periode.depart) * 60 - 30, ...reste };
  });
}

const colonnes = (ligne) => `(${Object.keys(ligne).join(', ')}) VALUES (${Object.keys(ligne).map((c) => `:${c}`).join(', ')})`;

export function creerDemo() {
  const db = ouvrirBase(':memory:');
  const maintenant = horodatage();
  const ajouter = (table, ligne) => Number(db.prepare(`INSERT INTO ${table} ${colonnes(ligne)}`).run(ligne).lastInsertRowid);

  ajouter('compte', { nom: ARBITRE, sel: '', empreinte: '' });
  MATCHS.forEach(({ semaine, heure, additionnel, evenements, trace, debrief, ...fiche }, i) => {
    const date = `${samedi(semaine)}T${heure}`;
    const id = ajouter('matchs', { ...fiche, date, cree_le: maintenant, modifie_le: maintenant });
    if (!evenements) return;
    const debut = ['+01:00', '+02:00'].map((fuseau) => Date.parse(`${date}:00${fuseau}`) / 1000).find((t) => versLocal(t) === date);
    const periodes = periodesDe(debut, additionnel);
    const cr = { v: 1, matchId: id, debut, equipes: [fiche.equipe_dom, fiche.equipe_ext], periodes, journal: journalDe(evenements, periodes), sprints: [], tab: null };
    ajouter('comptes_rendus', { match_id: id, cle: `demo-${i}`, recu_le: maintenant, contenu: JSON.stringify(cr) });
    if (trace) ajouter('traces', { match_id: id, nom: 'demonstration.tcx', recu_le: maintenant, points: JSON.stringify(courir(periodes, 11 + i)), tours: '[]', terrain: JSON.stringify(TERRAIN) });
    const texte = DEBRIEFS[debrief];
    if (!texte) return;
    for (const [critere, niveau, raison] of texte.notes) {
      ajouter('notes', { match_id: id, critere, niveau, raison, auteur: 'arbitre', modifie_le: maintenant });
    }
    ajouter('echanges_claude', { sujet: `match-${id}`, match_id: id, question: '', demande: '{}', etat: 'pret', debrief: texte.debrief, par: 'claude', choix: 'claude', valide: 1, cree_le: maintenant, fini_le: maintenant });
  });
  CONSEILS.forEach(([theme, type, texte]) => ajouter('conseils', { theme, type, texte, cree_le: maintenant }));
  FICHES.forEach(([rubrique, groupe, titre, texte], ordre) => ajouter('fiches', { rubrique, groupe, titre, texte, ordre }));
  ECHEANCES.forEach(([jours, titre]) => ajouter('echeances', { date: dansJours(jours), titre }));
  QUESTIONS.forEach(([theme, question, choix, explication, source, video = {}], ordre) => (
    ajouter('questions', { theme, question, choix: JSON.stringify(choix), explication, source, ordre, ...video })));
  CARTES.forEach(([groupe, theme, question, explication, source], i) => (
    ajouter('questions', { groupe, theme, question, choix: '[]', explication, source, ordre: QUESTIONS.length + i })));
  return creerApp(db);
}
