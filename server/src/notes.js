// Lecture, comparaison et ajout de textes, sans modèle.

const MOTS_VIDES = new Set(`les des une que qui quoi dans pour par sur avec sans mais donc pas plus moins tres trop bien
  est etait etais ete suis sont ont avait avais avoir etre fait faire faut cette ces ses mes mon son leur leurs
  nous vous ils elle elles moi lui aux tout tous toute meme comme quand alors puis aussi match`.split(/\s+/));
const LONGUEUR_RACINE = 5;

// Débuts des mots utiles, sans accents : "contestait" et "contestation" se ressemblent.
export function racines(texte) {
  const mots = texte.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[a-z]{3,}/g) ?? [];
  return new Set(mots.filter((m) => !MOTS_VIDES.has(m)).map((m) => m.slice(0, LONGUEUR_RACINE)));
}

export const motsCommuns = (a, b) => [...a].filter((x) => b.has(x)).length;

// Texte reçu, sans espaces autour ; vide si ce n'en est pas un.
export const texteDe = (valeur) => (typeof valeur === 'string' ? valeur.trim() : '');

// Texte complété d'une ligne, sauf si elle y est déjà.
export function ajouterTexte(actuel = '', ajout = '') {
  const [debut, suite] = [actuel.trim(), ajout.trim()];
  if (!suite || debut.includes(suite)) return debut;
  return debut ? `${debut}\n${suite}` : suite;
}
