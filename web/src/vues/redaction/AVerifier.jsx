// Nombres écrits par Qwen qui ne viennent ni des notes ni du match.
export default function AVerifier({ nombres }) {
  if (!nombres?.length) return null;
  return <p className="a-verifier">À vérifier : {nombres.join(', ')} {nombres.length > 1 ? 'ne figurent' : 'ne figure'} pas dans vos notes.</p>;
}
