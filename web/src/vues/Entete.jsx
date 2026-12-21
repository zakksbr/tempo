// Barre de titre du téléphone : retour à gauche, titre au centre, action à droite.
export default function Entete({ gauche, titre, droite }) {
  return (
    <header className="entete">
      <span>{gauche}</span>
      <h1>{titre}</h1>
      <span>{droite}</span>
    </header>
  );
}
