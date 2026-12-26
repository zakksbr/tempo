// Mètres au-dessus de 15 km/h, par tranche de 5 minutes, une période après l'autre.
const LARGEUR = 354;
const HAUTEUR = 100;
const ESPACE = 18; // entre les périodes

export default function Intensite({ tranches, minutesParPeriode }) {
  // une tranche entamée dans le temps additionnel et vide n'apporte rien
  const barres = tranches.filter((t) => t.metres > 0 || t.minute < (t.periode + 1) * minutesParPeriode);
  if (barres.length === 0) return null;
  const maximum = Math.max(1, ...barres.map((b) => b.metres));
  const periodes = Math.max(...barres.map((b) => b.periode));
  const pas = (LARGEUR - ESPACE * periodes) / barres.length;
  const plusHaute = barres.findIndex((b) => b.metres === maximum);
  return (
    <svg className="intensite" viewBox={`0 -18 ${LARGEUR} ${HAUTEUR + 42}`} role="img"
      aria-label={barres.map((b) => `${b.minute} min : ${b.metres} m`).join(', ')}>
      {barres.map((b, i) => {
        const x = i * pas + b.periode * ESPACE;
        const h = Math.max(1.5, (b.metres / maximum) * HAUTEUR);
        const premiere = i === 0 || barres[i - 1].periode !== b.periode;
        const rang = barres.slice(0, i).filter((a) => a.periode === b.periode).length;
        return (
          <g key={i}>
            <title>{`${b.minute}' à ${b.minute + 5}' : ${b.metres} m`}</title>
            <rect x={x} y={HAUTEUR - h} width={pas - 3} height={h} fill={b.metres > 0 ? 'var(--orange)' : '#4A4A4F'} />
            {(premiere || rang % 3 === 0) && <text x={x} y={HAUTEUR + 19}>{b.minute}'</text>}
            {i === plusHaute && <text className="maximum" x={x} y={HAUTEUR - h - 6}>{b.metres} m</text>}
          </g>
        );
      })}
    </svg>
  );
}
