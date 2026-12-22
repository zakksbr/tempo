// Texte saisi librement : un paragraphe par ligne.
export default function Paragraphes({ texte }) {
  const lignes = texte.split('\n').filter((l) => l.trim());
  if (lignes.length === 0) return null;
  return <div className="paragraphes">{lignes.map((l, i) => <p key={i}>{l}</p>)}</div>;
}
