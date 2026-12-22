// Tableau libellé / valeur. Les lignes sans valeur ne sont pas affichées.
export default function Lignes({ lignes }) {
  return (
    <dl className="lignes">
      {lignes.filter(([, valeur]) => valeur != null && valeur !== '' && valeur !== false).map(([libelle, valeur]) => (
        <div key={libelle}><dt>{libelle}</dt><dd>{valeur}</dd></div>
      ))}
    </dl>
  );
}
