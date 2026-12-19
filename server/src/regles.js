// Règles partagées : palette des équipes, catégories, compétitions, motifs IFAB,
// et validation d'une fiche de match envoyée par le dashboard.

// Même ordre que Couleurs.liste() sur la montre.
export const PALETTE = ['#2F80ED', '#EB5757', '#27AE60', '#F2C94C', '#F2994A', '#FFFFFF', '#9B51E0', '#828282'];

export const CATEGORIES = ['U15 et moins', 'U17', 'U19', 'Seniors'];
export const COMPETITIONS = ['Championnat', 'Coupe · prol.', 'Coupe · t.a.b.'];
export const ROLES = ['Central', 'Assistant'];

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

function entier(valeur, min, max, nom, erreurs) {
  const n = Number(valeur);
  if (!Number.isInteger(n) || n < min || n > max) {
    erreurs.push(`${nom} : entre ${min} et ${max}`);
    return min;
  }
  return n;
}

function nomEquipe(valeur, nom, erreurs) {
  const texte = String(valeur ?? '').trim().toUpperCase();
  if (texte.length === 0 || texte.length > 6) {
    erreurs.push(`${nom} : abréviation de 1 à 6 caractères`);
  }
  return texte;
}

// Fiche de match du dashboard -> colonnes de la table matchs.
// Renvoie { match } ou { erreurs: [...] }.
export function validerMatch(corps) {
  const erreurs = [];
  const c = corps ?? {};
  const date = String(c.date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(date)) {
    erreurs.push('date : format AAAA-MM-JJTHH:MM');
  }
  const categorie = entier(c.categorie ?? 1, 0, 3, 'catégorie', erreurs);
  const match = {
    date,
    stade: String(c.stade ?? '').trim().slice(0, 80),
    equipe_dom: nomEquipe(c.equipe_dom, 'équipe domicile', erreurs),
    equipe_ext: nomEquipe(c.equipe_ext, 'équipe extérieur', erreurs),
    couleur_dom: entier(c.couleur_dom ?? 0, 0, PALETTE.length - 1, 'couleur domicile', erreurs),
    couleur_ext: entier(c.couleur_ext ?? 4, 0, PALETTE.length - 1, 'couleur extérieur', erreurs),
    competition: entier(c.competition ?? 0, 0, 2, 'compétition', erreurs),
    categorie,
    duree: entier(c.duree ?? dureeParDefaut(categorie), 20, 60, 'durée', erreurs),
    carton_blanc: c.carton_blanc === false || c.carton_blanc === 0 ? 0 : 1,
    role: entier(c.role ?? 0, 0, 1, 'rôle', erreurs),
    notes: String(c.notes ?? '').trim().slice(0, 500),
  };
  return erreurs.length > 0 ? { erreurs } : { match };
}
