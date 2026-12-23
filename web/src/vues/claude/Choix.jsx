// À qui confier le travail : un bouton pour Claude, un pour Qwen, selon qui est branché.
const NOMS = { claude: 'Claude', qwen: 'Qwen' };

// `principal` : le geste attendu sur cette page, Claude est alors mis en avant.
export default function Choix({ titre, branche, principal, disabled, onChoisir }) {
  const possibles = Object.keys(NOMS).filter((cle) => branche[cle]);
  return (
    <div className="choix" role="group" aria-label={titre}>
      <p>{titre}</p>
      {possibles.map((cle, i) => (
        <button key={cle} type="button" className={principal && i === 0 ? 'bouton' : 'demander'} disabled={disabled} onClick={() => onChoisir(cle)}>{NOMS[cle]}</button>
      ))}
    </div>
  );
}
