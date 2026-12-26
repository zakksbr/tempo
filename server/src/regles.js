// Règles partagées : palette des équipes, motifs IFAB, durée par défaut
// et validation d'une fiche de match envoyée par le dashboard.

// Même ordre que Couleurs.liste() sur la montre.
export const PALETTE = ['#2F80ED', '#EB5757', '#27AE60', '#F2C94C', '#F2994A', '#FFFFFF', '#9B51E0', '#828282'];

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

// Durée d'une période selon la catégorie : 2 × 40 pour les U15 et en dessous, 2 × 45 au-dessus.
export function dureeParDefaut(categorie) {
  return categorie === 0 ? 40 : 45;
}

// Index de couleur à partir d'une couleur envoyée par la montre (0x2F80ED).
export function indexCouleur(valeur) {
  if (typeof valeur !== 'number') return 0;
  const hex = '#' + valeur.toString(16).toUpperCase().padStart(6, '0');
  const i = PALETTE.indexOf(hex);
  return i < 0 ? 0 : i;
}

// Ressenti après un match, de 1 à 5.
export const RESSENTIS = ['Très dur', 'Dur', 'Moyen', 'Bien', 'Très bien'];

// Thèmes d'un débrief, dans l'ordre d'affichage.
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
  { code: 'MS', nom: 'Manquement significatif' },
  { code: 'PA', nom: 'Point à améliorer' },
  { code: 'QA', nom: 'Qualité acquise' },
  { code: 'PF', nom: 'Point fort' },
];
const TYPES_CONSEIL = ['conseil', 'exercice', 'constat'];

export const estUnTheme = (cle) => THEMES.some((t) => t.cle === cle);
export const estUnCritere = (cle) => CRITERES.some((c) => c.cle === cle);

function entier(valeur, min, max, nom, erreurs) {
  const n = Number(valeur);
  if (!Number.isInteger(n) || n < min || n > max) {
    erreurs.push(`${nom} : entre ${min} et ${max}`);
    return min;
  }
  return n;
}

// Abréviation choisie par l'arbitre, la seule envoyée à la montre.
function abreviation(valeur, nom, erreurs) {
  const texte = String(valeur ?? '').trim().toUpperCase();
  if (texte.length === 0 || texte.length > 6) {
    erreurs.push(`${nom} : abréviation de 1 à 6 caractères`);
  }
  return texte;
}

const absent = (valeur) => valeur == null || valeur === '';

// Score saisi à la main : les deux nombres, ou aucun.
function scoreSaisi(dom, ext, erreurs) {
  if (absent(dom) && absent(ext)) return { score_dom: null, score_ext: null };
  if (absent(dom) || absent(ext)) erreurs.push('score : les deux équipes, ou aucune');
  return { score_dom: entier(dom ?? 0, 0, 99, 'score domicile', erreurs), score_ext: entier(ext ?? 0, 0, 99, 'score extérieur', erreurs) };
}

function montant(valeur, erreurs) {
  if (absent(valeur)) return null;
  const n = Number(String(valeur).replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 9999) erreurs.push('indemnité : montant en euros');
  return Math.round(n * 100) / 100;
}

// « 2026-02-30T15:00 » a le bon format, mais n'existe pas.
function estUneDate(date) {
  const instant = new Date(`${date}Z`);
  return !Number.isNaN(instant.getTime()) && instant.toISOString().slice(0, 16) === date;
}

// Fiche de match du dashboard -> colonnes de la table matchs.
// Renvoie { match } ou { erreurs: [...] }.
export function validerMatch(corps) {
  const erreurs = [];
  const c = corps ?? {};
  const date = String(c.date ?? '');
  const score = scoreSaisi(c.score_dom, c.score_ext, erreurs);
  if (!estUneDate(date)) erreurs.push('date : format AAAA-MM-JJTHH:MM');
  const categorie = entier(c.categorie ?? 1, 0, 3, 'catégorie', erreurs);
  const match = {
    date,
    stade: String(c.stade ?? '').trim().slice(0, 80),
    equipe_dom: abreviation(c.equipe_dom, 'équipe domicile', erreurs),
    equipe_ext: abreviation(c.equipe_ext, 'équipe extérieur', erreurs),
    nom_dom: String(c.nom_dom ?? '').trim().slice(0, 60),
    nom_ext: String(c.nom_ext ?? '').trim().slice(0, 60),
    couleur_dom: entier(c.couleur_dom ?? 0, 0, PALETTE.length - 1, 'couleur domicile', erreurs),
    couleur_ext: entier(c.couleur_ext ?? 4, 0, PALETTE.length - 1, 'couleur extérieur', erreurs),
    competition: entier(c.competition ?? 0, 0, 2, 'compétition', erreurs),
    categorie,
    duree: entier(c.duree ?? dureeParDefaut(categorie), 20, 60, 'durée', erreurs),
    carton_blanc: c.carton_blanc === false || c.carton_blanc === 0 ? 0 : 1,
    role: entier(c.role ?? 0, 0, 1, 'rôle', erreurs),
    notes: String(c.notes ?? '').trim().slice(0, 500),
    epreuve: String(c.epreuve ?? '').trim().slice(0, 120),
    ...score,
    indemnite: montant(c.indemnite, erreurs),
  };
  return erreurs.length > 0 ? { erreurs } : { match };
}

// Notes d'après-match -> { bilan, ressenti }, ressenti null s'il n'est pas noté.
// Renvoie { bilan } ou { erreurs: [...] }.
export function validerBilan(corps) {
  const erreurs = [];
  const c = corps ?? {};
  const ressenti = c.ressenti == null ? null : entier(c.ressenti, 1, RESSENTIS.length, 'ressenti', erreurs);
  const bilan = { bilan: String(c.bilan ?? '').trim().slice(0, 5000), ressenti };
  return erreurs.length > 0 ? { erreurs } : { bilan };
}

// Compte rendu envoyé par la montre ou importé (format : timeline.js). Seule sa structure est
// vérifiée : gardé tel quel, il doit pouvoir être relu à chaque affichage.
const INSTANT_MAX = 4_102_444_800; // 2100
const estUneListe = (liste) => Array.isArray(liste) && liste.every((x) => x !== null && typeof x === 'object');
export function validerCompteRendu(cr) {
  return cr !== null && typeof cr === 'object'
    && Number.isFinite(cr.debut) && cr.debut >= 0 && cr.debut < INSTANT_MAX
    && Array.isArray(cr.equipes) && cr.equipes.length === 2 && cr.equipes.every((e) => typeof e === 'string')
    && ['periodes', 'journal', 'sprints'].every((cle) => cr[cle] == null || estUneListe(cr[cle]))
    && (cr.tab == null || estUneListe(cr.tab.tirs));
}

// Débrief d'un thème -> { constat, a_travailler }.
export function validerDebrief(corps) {
  return {
    constat: String(corps?.constat ?? '').trim().slice(0, 5000),
    a_travailler: String(corps?.a_travailler ?? '').trim().slice(0, 2000),
  };
}

// Note d'un critère de la grille -> { niveau, auteur, raison }, ou { erreurs }.
//   auteur : 'propose' (à confirmer), 'arbitre' (sa propre note) ou 'observateur' (rapport de la CDA),
//   du moins au plus sûr : une note ne remplace jamais une note plus sûre
export const AUTEURS = ['propose', 'arbitre', 'observateur'];
export function validerNote(corps) {
  const erreurs = [];
  const note = {
    niveau: entier(corps?.niveau, 1, NIVEAUX.length, 'niveau', erreurs),
    auteur: corps?.auteur ?? 'arbitre',
    raison: String(corps?.raison ?? '').trim().slice(0, 500),
  };
  if (!AUTEURS.includes(note.auteur)) erreurs.push('auteur inconnu');
  return erreurs.length > 0 ? { erreurs } : { note };
}

// Conseil, exercice ou constat hors match, rattaché à un thème.
export function validerConseil(corps) {
  const erreurs = [];
  const c = corps ?? {};
  const conseil = {
    theme: String(c.theme ?? ''),
    type: String(c.type ?? ''),
    texte: String(c.texte ?? '').trim().slice(0, 2000),
    fait: c.fait === true || c.fait === 1 ? 1 : 0,
  };
  if (!estUnTheme(conseil.theme)) erreurs.push('thème inconnu');
  if (!TYPES_CONSEIL.includes(conseil.type)) erreurs.push('type inconnu');
  if (!conseil.texte) erreurs.push('texte vide');
  return erreurs.length > 0 ? { erreurs } : { conseil };
}

// Événement de la timeline saisi dans le dashboard -> champs du journal de la montre.
// Un numéro ou un motif peut manquer.
const TYPES_EVENEMENT = ['but', 'carton', 'remplacement', 'blessure'];
const FAMILLE_MOTIF = { J: 'A', R: 'E' };

export function validerEvenement(corps) {
  const erreurs = [];
  const c = corps ?? {};
  const numero = (valeur, nom) => (absent(valeur) ? null : entier(valeur, 1, 99, nom, erreurs));
  const evenement = {
    type: String(c.type ?? ''),
    eq: entier(absent(c.eq) ? -1 : c.eq, 0, 1, 'équipe', erreurs),
    num: numero(c.num, 'numéro'),
    min: String(c.min ?? '').trim(),
  };
  if (!TYPES_EVENEMENT.includes(evenement.type)) erreurs.push('type inconnu');
  if (!/^[1-9]\d{0,2}(\+[1-9]\d?)?$/.test(evenement.min)) erreurs.push('minute à remplir');
  if (evenement.type === 'remplacement') evenement.entrant = numero(c.entrant, 'numéro entrant');
  if (evenement.type === 'carton') {
    evenement.c = String(c.c ?? '');
    evenement.motif = absent(c.motif) || evenement.c === 'B' ? null : String(c.motif);
    if (!['J', 'R', 'B'].includes(evenement.c)) erreurs.push('couleur du carton à choisir');
    if (evenement.motif && (!MOTIFS[evenement.motif] || !evenement.motif.startsWith(FAMILLE_MOTIF[evenement.c]))) erreurs.push('motif inconnu pour ce carton');
  }
  return erreurs.length > 0 ? { erreurs } : { evenement };
}

// Position du terrain, réglée à la main : centre (mètres), sens de la longueur (degrés), dimensions.
// Renvoie null si une valeur est impossible.
export function validerTerrain(corps) {
  const bornes = { x: [-1000, 1000], y: [-1000, 1000], angle: [-360, 360], longueur: [30, 130], largeur: [20, 100] };
  const terrain = {};
  for (const [cle, [min, max]] of Object.entries(bornes)) {
    const n = Number(corps?.[cle]);
    if (absent(corps?.[cle]) || !Number.isFinite(n) || n < min || n > max) return null;
    terrain[cle] = n;
  }
  return terrain;
}
