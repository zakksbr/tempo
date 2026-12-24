// Listes partagées avec le serveur (server/src/regles.js) et la montre.
export const PALETTE = ['#2F80ED', '#EB5757', '#27AE60', '#F2C94C', '#F2994A', '#FFFFFF', '#9B51E0', '#828282'];
// Mêmes couleurs, éclaircies pour écrire un nom d'équipe sur fond sombre.
export const PALETTE_TEXTE = ['#5A9BF6', '#F47C7C', '#42BE78', '#F2C94C', '#F2994A', '#FFFFFF', '#B983EA', '#A3A3A8'];
export const NOMS_COULEURS = ['Bleu', 'Rouge', 'Vert', 'Jaune', 'Orange', 'Blanc', 'Violet', 'Gris'];
export const CATEGORIES = ['U15 et moins', 'U16-U17', 'U18-U19', 'Seniors'];
export const COMPETITIONS = ['Championnat', 'Coupe, prolongations', 'Coupe, tirs au but'];
export const COMPETITIONS_COURTES = ['Championnat', 'Prolongations', 'Tirs au but'];
export const ROLES = ['Central', 'Assistant'];
export const RESSENTIS = ['Très dur', 'Dur', 'Moyen', 'Bien', 'Très bien'];
export const THEMES = [
  { cle: 'parole', nom: 'Prise de parole' },
  { cle: 'discipline', nom: 'Discipline' },
  { cle: 'placement', nom: 'Placement' },
  { cle: 'physique', nom: 'Physique' },
  { cle: 'lecture', nom: 'Lecture du jeu' },
  { cle: 'sifflet', nom: 'Sifflet et gestes' },
  { cle: 'assistants', nom: 'Assistants' },
  { cle: 'organisation', nom: 'Organisation' },
];

// Grille d'observation des jeunes arbitres (JAD) : critères du rapport de la CDA, dans l'ordre
// de ses quatre domaines. `theme` : thème du débrief où le critère se note.
export const DOMAINES = [
  { cle: 'physique', nom: 'Potentiel physique au service du jeu' },
  { cle: 'technique', nom: 'Compétences techniques' },
  { cle: 'discipline', nom: 'Compétences disciplinaires, gestion du match' },
  { cle: 'personnalite', nom: 'Personnalité dans et autour du match' },
];
export const CRITERES = [
  { cle: 'endurance', domaine: 'physique', theme: 'physique', nom: 'Activité, condition physique, endurance' },
  { cle: 'rythme', domaine: 'physique', theme: 'physique', nom: 'Changements de rythme selon le jeu' },
  { cle: 'remises', domaine: 'physique', theme: 'placement', nom: 'Placements sur remises en jeu' },
  { cle: 'diagonale', domaine: 'physique', theme: 'placement', nom: 'Diagonale et anticipation' },
  { cle: 'courses', domaine: 'physique', theme: 'physique', nom: 'Styles de courses (à reculons, aisance)' },
  { cle: 'lois', domaine: 'technique', theme: 'lecture', nom: 'Lois du jeu et exécution des remises en jeu' },
  { cle: 'fautes', domaine: 'technique', theme: 'lecture', nom: 'Détection des fautes' },
  { cle: 'avantage', domaine: 'technique', theme: 'lecture', nom: 'Application de l\'avantage' },
  { cle: 'lisibilite', domaine: 'technique', theme: 'sifflet', nom: 'Lisibilité des décisions' },
  { cle: 'protection', domaine: 'technique', theme: 'lecture', nom: 'Protection des joueurs' },
  { cle: 'sifflet', domaine: 'technique', theme: 'sifflet', nom: 'Coup de sifflet net' },
  { cle: 'procedures', domaine: 'technique', theme: 'organisation', nom: 'Procédures des remplacements et des blessés' },
  { cle: 'prevention', domaine: 'discipline', theme: 'discipline', nom: 'Prévention, mise en garde' },
  { cle: 'delivrance', domaine: 'discipline', theme: 'discipline', nom: 'Procédure de délivrance des sanctions' },
  { cle: 'coherence', domaine: 'discipline', theme: 'discipline', nom: 'Sanctions cohérentes et pertinentes' },
  { cle: 'autorite', domaine: 'personnalite', theme: 'discipline', nom: 'Autorité naturelle' },
  { cle: 'collaboration', domaine: 'personnalite', theme: 'assistants', nom: 'Collaboration avec les assistants' },
  { cle: 'courage', domaine: 'personnalite', theme: 'discipline', nom: 'Courage et prises de responsabilités' },
  { cle: 'relationnel', domaine: 'personnalite', theme: 'parole', nom: 'Relationnel (délégué, dirigeants, capitaines, joueurs)' },
  { cle: 'administratif', domaine: 'personnalite', theme: 'organisation', nom: 'Devoirs administratifs' },
];
// Niveaux 1 à 4, comme sur le rapport.
export const NIVEAUX = [
  { code: 'MS', nom: 'Manquement significatif', pluriel: 'Manquements significatifs', court: 'Manquement' },
  { code: 'PA', nom: 'Point à améliorer', pluriel: 'Points à améliorer', court: 'À améliorer' },
  { code: 'QA', nom: 'Qualité acquise', pluriel: 'Qualités acquises', court: 'Acquis' },
  { code: 'PF', nom: 'Point fort', pluriel: 'Points forts', court: 'Point fort' },
];

// Motifs IFAB (Loi 12), libellés du cahier des charges.
export const MOTIFS = {
  A1: 'Retarder la reprise du jeu',
  A2: 'Manifester sa désapprobation en paroles ou en actes',
  A3: 'Entrer, revenir sur le terrain ou le quitter sans permission',
  A4: 'Ne pas respecter la distance requise',
  A5: 'Enfreindre avec persistance les Lois du Jeu',
  A6: 'Comportement antisportif',
  A7: 'Pénétrer dans la zone de visionnage',
  A8: 'Faire de manière excessive le signe de visionnage',
  E1: 'Annihiler une occasion de but par une main délibérée',
  E2: 'Annihiler une occasion de but par une main non délibérée hors de sa surface',
  E3: "Annihiler une occasion de but manifeste par une faute",
  E4: 'Faute grossière',
  E5: 'Mordre ou cracher sur quelqu\'un',
  E6: 'Acte de brutalité',
  E7: 'Se couvrir la bouche en s\'adressant à un adversaire',
  E8: 'Propos ou gestes blessants, injurieux ou grossiers',
  E9: 'Quitter le terrain pour protester',
  E10: 'Inciter d\'autres joueurs à quitter le terrain',
  E11: 'Second avertissement',
  E12: 'Pénétrer dans la salle de vidéo',
};

export function dureeParDefaut(categorie) {
  return categorie === 0 ? 40 : 45;
}

const HEURE_INCONNUE = '00:00';
const jours = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const joursLongs = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const moisCourts = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

function decouper(date) {
  const [j, h] = date.split('T');
  const [a, m, d] = j.split('-').map(Number);
  return { a, m, d, h, semaine: new Date(Date.UTC(a, m - 1, d)).getUTCDay() };
}

// "2026-12-20T15:00" -> "dim. 20 déc."
export function jourCourt(date) {
  const x = decouper(date);
  return `${jours[x.semaine]} ${x.d} ${moisCourts[x.m - 1]}`;
}

// "2026-12-20T15:00" -> "Dimanche 20 décembre à 15:00". Minuit : heure inconnue, pas affichée.
export function dateLongue(date) {
  const x = decouper(date);
  return `${joursLongs[x.semaine]} ${x.d} ${mois[x.m - 1]}${x.h === HEURE_INCONNUE ? '' : ` à ${x.h}`}`;
}

// "15:00", ou null si l'heure n'est pas connue.
export function heure(date) {
  const h = date.split('T')[1];
  return h === HEURE_INCONNUE ? null : h;
}

// Jours entre aujourd'hui et le match (négatif s'il est passé).
export function joursAvant(date) {
  const x = decouper(date);
  const auj = new Date();
  return Math.round((Date.UTC(x.a, x.m - 1, x.d) - Date.UTC(auj.getFullYear(), auj.getMonth(), auj.getDate())) / 86400000);
}

// "aujourd'hui", "demain", "dans 16 jours"
export function dansCombien(date) {
  const n = joursAvant(date);
  if (n <= 0) return 'aujourd\'hui';
  return n === 1 ? 'demain' : `dans ${n} jours`;
}

// ISO -> "19/12 à 19:58"
export function horodatageCourt(iso) {
  if (!iso) return 'jamais';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} à ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// Nom complet, ou abréviation si le match a été créé sur la montre.
export const nomDom = (m) => m.nom_dom || m.equipe_dom;
export const nomExt = (m) => m.nom_ext || m.equipe_ext;

// Temps écoulé depuis un instant : "42 s", "3 min 07".
export function depuis(iso) {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`;
}
