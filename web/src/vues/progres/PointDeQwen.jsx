// Le point sur la saison, rédigé par Qwen à partir des observations calculées. Les priorités
// sont des conseils et exercices déjà notés dans Tempo : Qwen choisit, il n'en invente pas.
import { api } from '../../api.js';
import { enCours, useRedactions } from '../../redactions.js';
import { THEMES, horodatageCourt } from '../../regles.js';
import Paragraphes from '../Paragraphes.jsx';
import Attente from '../redaction/Attente.jsx';
import AVerifier from '../redaction/AVerifier.jsx';

function Point({ r: { resultat: { progres, freins, priorites, aVerifier }, fini_le } }) {
  return (
    <div className="proposition">
      {freins && <><h3>Ce qui vous freine</h3><Paragraphes texte={freins} /></>}
      {progres && <><h3>Ce qui avance</h3><Paragraphes texte={progres} /></>}
      {priorites.length > 0 && (
        <>
          <h3>À travailler d'abord</h3>
          <ul className="priorites">
            {priorites.map((p) => (
              <li key={p.texte}><a href={`#/debriefs/themes/${p.theme}`}>
                <strong>{THEMES.find((t) => t.cle === p.theme).nom}</strong>{p.texte}
                {p.pourquoi && <span className="precision">{p.pourquoi}</span>}
              </a></li>
            ))}
          </ul>
        </>
      )}
      <AVerifier nombres={aVerifier} source="vos données" />
      <p className="precision">Écrit par Qwen le {horodatageCourt(fini_le)}.</p>
    </div>
  );
}

export default function PointDeQwen() {
  const { redacteur, redactions: [r], erreur, faire } = useRedactions(null, 'bilan');
  if (!redacteur && !r) return null;
  return (
    <section className="redaction">
      <h2>Le résumé de Qwen</h2>
      {!r && <p className="explication">Il lit vos débriefs et vos chiffres, puis explique ce qui vous freine et par quoi commencer.</p>}
      {r?.etat === 'pret' && <Point r={r} />}
      {r && (enCours(r) || r.etat === 'echec') && <Attente redaction={r} faire={faire} />}
      {erreur && <p className="erreur">{erreur}</p>}
      {redacteur && (!r || r.etat === 'pret') && (
        <button type="button" className="action" onClick={() => faire(api.demanderBilan)}>{r ? 'Refaire le résumé' : 'Demander un résumé à Qwen'}</button>
      )}
    </section>
  );
}
