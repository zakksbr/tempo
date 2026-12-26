// Fiches rangées par groupe. Toucher un titre ouvre la fiche dessous.
import { useState } from 'react';
import { motTrouve } from '../../fiches.js';
import Fiche from './Fiche.jsx';
import Texte from './Texte.jsx';

export const parGroupe = (fiches) => [...Map.groupBy(fiches, (f) => f.groupe)].map(([nom, liste]) => ({ nom, fiches: liste.map((fiche) => ({ fiche })) }));

function Extrait({ texte, demande }) {
  return <span className="extrait">{texte.split(/(\s+)/).map((mot, i) => (motTrouve(mot, demande) ? <mark key={i}>{mot}</mark> : mot))}</span>;
}

// `groupes` : [{ nom, fiches: [{ fiche, extraits? }] }]. `demande` : mots cherchés, surlignés.
// Une fiche avec `source` est une carte de révision : elle se lit, sans se corriger.
export default function ListeFiches({ groupes, demande = '', onCorrige }) {
  const [ouverte, setOuverte] = useState(null);
  return groupes.map(({ nom, fiches }) => (
    <section key={nom} className="niveau">
      {nom && <h2>{nom}</h2>}
      <ul>
        {fiches.map(({ fiche, extraits = [] }) => {
          const estOuverte = ouverte === fiche.id;
          return (
            <li key={fiche.id}>
              <button type="button" aria-expanded={estOuverte} onClick={() => setOuverte(estOuverte ? null : fiche.id)}>
                <span>{fiche.titre}{!estOuverte && extraits.map((e) => <Extrait key={e} texte={e} demande={demande} />)}</span>
              </button>
              {estOuverte && (fiche.source
                ? <div className="fiche"><Texte texte={`${fiche.texte}\n\nSource : ${fiche.source}`} /></div>
                : <Fiche fiche={fiche} onCorrige={onCorrige} />)}
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
