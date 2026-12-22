// Terrain vu de dessus, en mètres. `fond` : calque sous les lignes (heatmap), `children` : tracés SVG dessus.
const BORD = 3;

// Surfaces du football à 11, ramenées à l'échelle sur un terrain réduit.
function Lignes({ longueur: L, largeur: l }) {
  const reduit = L < 90;
  const [surface, large, but, largeBut, rond] = reduit ? [13, 26, 0, 0, 6] : [16.5, 40.32, 5.5, 18.32, 9.15];
  const haut = (taille) => (l - taille) / 2;
  return (
    <g fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth={L / 300}>
      <rect width={L} height={l} />
      <path d={`M${L / 2} 0V${l}`} />
      <circle cx={L / 2} cy={l / 2} r={rond} />
      <rect y={haut(large)} width={surface} height={large} />
      <rect x={L - surface} y={haut(large)} width={surface} height={large} />
      {but > 0 && <rect y={haut(largeBut)} width={but} height={largeBut} />}
      {but > 0 && <rect x={L - but} y={haut(largeBut)} width={but} height={largeBut} />}
    </g>
  );
}

export default function Terrain({ terrain, fond, description, children }) {
  const { longueur: L, largeur: l } = terrain;
  const pourcent = (n, total) => `${(100 * n) / (total + 2 * BORD)}%`;
  return (
    <div className="terrain" style={{ aspectRatio: `${L + 2 * BORD} / ${l + 2 * BORD}` }} role="img" aria-label={description}>
      {fond && <div className="fond" style={{ inset: `${pourcent(BORD, l)} ${pourcent(BORD, L)}` }}>{fond}</div>}
      <svg viewBox={`${-BORD} ${-BORD} ${L + 2 * BORD} ${l + 2 * BORD}`} aria-hidden="true">
        <Lignes longueur={L} largeur={l} />
        {children}
      </svg>
    </div>
  );
}
