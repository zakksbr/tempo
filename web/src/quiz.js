// Quiz et cartes : choix des questions d'une série et bilan par thème.
export const TAILLE = 10;

// Le serveur range les cartes de révision avec les questions : elles ont un groupe.
export const estCarte = (q) => Boolean(q.groupe);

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

// Questions dans le désordre. Le premier choix reçu est le bon : les choix sont mélangés, sauf pour
// une faute à juger, où ils vont toujours du jeu qui continue au carton rouge.
export function preparer(questions) {
  return melanger(questions).map((q) => ({
    ...q, bonne: q.choix[0], choix: q.formation ? [...q.choix].sort((a, b) => gravite(a) - gravite(b)) : melanger(q.choix),
  }));
}

// ---- Fautes à juger ----

const LAISSER = 'Je laisse jouer';
const estSimulation = (choix) => choix.startsWith('Simulation');
const estFaute = (choix) => choix !== LAISSER && !estSimulation(choix);

function gravite(choix) {
  if (choix === LAISSER) return 0;
  if (estSimulation(choix)) return 4;
  return choix.includes('rouge') ? 3 : choix.includes('jaune') ? 2 : 1;
}

// D'après la dernière réponse à chaque action : fautes manquées, sifflées à tort, sanctions à revoir.
export function bilanFautes(questions) {
  const jugees = questions.filter((q) => q.juste != null);
  const ratees = jugees.filter((q) => !q.juste && q.choisi);
  const manquees = ratees.filter((q) => estFaute(q.choix[0]) && !estFaute(q.choisi)).length;
  const aTort = ratees.filter((q) => !estFaute(q.choix[0]) && estFaute(q.choisi)).length;
  return { jugees: jugees.length, manquees, aTort, sanctions: ratees.length - manquees - aTort };
}

// -> [{ nom, questions, vues, justes }]
export function parTheme(questions) {
  return [...Map.groupBy(questions, (q) => q.theme)]
    .map(([nom, liste]) => ({ nom, questions: liste, vues: liste.filter((q) => q.juste != null).length, justes: liste.filter((q) => q.juste).length }));
}
