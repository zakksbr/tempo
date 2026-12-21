// Logo de Tempo : rond central en cadran, aiguille jaune (docs/logo).
// `anime` : l'aiguille fait le tour du cadran et trace le cercle derrière elle.
export function Logo({ taille = 28, anime = false }) {
  return (
    <svg className={`logo${anime ? ' anime' : ''}`} width={taille} height={taille} viewBox="0 0 100 100" aria-hidden="true">
      <circle className="logo-piste" cx="50" cy="50" r="43" />
      <circle className="logo-cercle" cx="50" cy="50" r="43" pathLength="100" />
      <path className="logo-ligne" d="M50 7V34M50 66V93" />
      <circle className="logo-ligne" cx="50" cy="50" r="16" />
      <g className="logo-aiguille">
        <path d="M50 50L71 29" />
        <circle cx="50" cy="50" r="6" />
      </g>
    </svg>
  );
}

// Attente : pleine page à l'ouverture, dans la page ensuite (elle n'apparaît
// qu'après un court délai, pour ne pas clignoter quand la réponse est rapide).
export function Chargement({ pleinePage = false }) {
  return (
    <div className={`chargement${pleinePage ? ' pleine-page' : ''}`} role="status" aria-label="Chargement">
      <Logo taille={pleinePage ? 112 : 64} anime />
    </div>
  );
}
