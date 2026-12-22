// Chiffres du match entier, puis de chaque période.
const TITRES = ['1re', '2e', '1re prol.', '2e prol.'];
const km = (m) => (m / 1000).toFixed(2).replace('.', ',');

const LIGNES = [
  ['Distance (km)', (r) => km(r.distance)],
  ['Plus de 18 km/h (m)', (r) => r.hauteIntensite],
  ['Courses rapides', (r) => r.courses],
  ['Vitesse max (km/h)', (r) => String(r.vitesseMax).replace('.', ',')],
  ['Cardio moyen', (r) => r.fcMoyenne],
  ['Cardio max', (r) => r.fcMax],
  ['Couloir central (%)', (r) => r.couloirCentral],
];

export default function Tableau({ analyse: { total, parPeriode } }) {
  const colonnes = parPeriode.length > 1 ? [total, ...parPeriode] : [total];
  return (
    <table className="tableau">
      <thead>
        <tr><td />{colonnes.map((_, i) => <th key={i} scope="col">{i === 0 ? 'Match' : TITRES[i - 1]}</th>)}</tr>
      </thead>
      <tbody>
        {LIGNES.map(([nom, valeur]) => (
          <tr key={nom}><th scope="row">{nom}</th>{colonnes.map((r, i) => <td key={i}>{valeur(r) ?? '-'}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}
