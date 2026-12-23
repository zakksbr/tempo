// Quiz : choix des questions d'une série et bilan par thème.
export const TAILLE = 10;

function melanger(liste) {
  const m = [...liste];
  for (let i = m.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [m[i], m[j]] = [m[j], m[i]];
  }
  return m;
}

// Ratées d'abord, puis jamais vues, puis réussies, les plus anciennes en premier.
const urgence = (q) => (q.juste === false ? 0 : q.juste == null ? 1 : 2);

// Une moitié au plus de questions ratées : la série apporte toujours du nouveau s'il en reste.
export function composer(questions, taille = TAILLE) {
  const triees = melanger(questions).sort((a, b) => urgence(a) - urgence(b) || (a.le ?? '').localeCompare(b.le ?? ''));
  const ratees = triees.filter((q) => q.juste === false);
  const autres = triees.filter((q) => q.juste !== false);
  const nbRatees = Math.min(ratees.length, Math.max(Math.ceil(taille / 2), taille - autres.length));
  return preparer([...ratees.slice(0, nbRatees), ...autres.slice(0, taille - nbRatees)]);
}

// Questions dans le désordre, avec leurs choix mélangés. Le premier choix reçu est le bon.
export function preparer(questions) {
  return melanger(questions).map((q) => ({ ...q, bonne: q.choix[0], choix: melanger(q.choix) }));
}

// -> [{ nom, questions, vues, justes }]
export function parTheme(questions) {
  return [...Map.groupBy(questions, (q) => q.theme)]
    .map(([nom, liste]) => ({ nom, questions: liste, vues: liste.filter((q) => q.juste != null).length, justes: liste.filter((q) => q.juste).length }));
}
