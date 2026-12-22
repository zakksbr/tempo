export default function EtatEnregistrement({ etat, reessayer }) {
  return (
    <p className={etat.echec ? 'erreur' : 'etat'} role="status">
      {etat.texte}
      {etat.echec && <button type="button" className="action" onClick={reessayer}>Réessayer</button>}
    </p>
  );
}
