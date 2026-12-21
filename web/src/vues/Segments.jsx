// Choix exclusif entre quelques options courtes. `valeur` : position choisie, ou null.
export default function Segments({ nom, options, valeur, onChoisir }) {
  return (
    <div className="segments" role="radiogroup" aria-label={nom}>
      {options.map((o, i) => (
        <button key={o} type="button" role="radio" aria-checked={valeur === i}
          className={valeur === i ? 'actif' : ''} onClick={() => onChoisir(i)}>{o}</button>
      ))}
    </div>
  );
}
