// Ouvre l'appli Claude de l'ordinateur sur une question déjà écrite. Claude lit ensuite Tempo
// avec son connecteur (mcp/), qui n'existe pas sur téléphone : rien ne s'y affiche.
const SUR_TELEPHONE = /iPhone|iPad|Android/.test(navigator.userAgent);

export default function LienClaude({ question }) {
  if (SUR_TELEPHONE) return null;
  return <a className="action" href={`claude://claude.ai/new?q=${encodeURIComponent(question)}`}>Demander à Claude</a>;
}
