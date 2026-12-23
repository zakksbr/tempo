// Découpage et comparaison de textes, sans modèle : idées d'une note, mots en commun.

// Notes à chaud -> une idée par ligne ou par phrase, sans tiret ni numéro devant.
export function decouperEnIdees(notes) {
  return notes.split(/\n+|(?<=[.!?;])\s+/)
    .map((t) => t.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, '').trim())
    .filter((t) => /\p{L}{2}/u.test(t));
}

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

const enPhrase = (t) => {
  const net = t.trim().replace(/[,;]$/, '');
  return `${net.charAt(0).toUpperCase()}${net.slice(1)}${/[.!?…]$/.test(net) ? '' : '.'}`;
};

// "Mes assistants étaient bien et mes gestes parfaits." -> ses deux idées. Coupe après la
// première phrase, sinon au premier « et » ou « mais » ; rend deux fois le texte s'il n'y en a pas.
export function couperEnDeux(texte) {
  const coupe = texte.match(/^(.+?[.!?])\s+(\S.*)$/s) ?? texte.match(/^(.+?)\n+(\S.*)$/s) ?? texte.match(/^(.+?),?\s+(?:et|mais)\s+(\S.*)$/s);
  return coupe ? [enPhrase(coupe[1]), enPhrase(coupe[2])] : [texte, texte];
}

// Texte complété d'une ligne, sauf si elle y est déjà.
export function ajouterTexte(actuel = '', ajout = '') {
  const [debut, suite] = [actuel.trim(), ajout.trim()];
  if (!suite || debut.includes(suite)) return debut;
  return debut ? `${debut}\n${suite}` : suite;
}
