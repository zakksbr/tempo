// Fiches rangées par groupe. Toucher un titre ouvre la fiche dessous.
import { useState } from 'react';
import { motTrouve } from '../../fiches.js';
import Fiche from './Fiche.jsx';

export const parGroupe = (fiches) => [...Map.groupBy(fiches, (f) => f.groupe)].map(([nom, liste]) => ({ nom, fiches: liste.map((fiche) => ({ fiche })) }));

function Extrait({ texte, demande }) {
  return <span className="extrait">{texte.split(/(\s+)/).map((mot, i) => (motTrouve(mot, demande) ? <mark key={i}>{mot}</mark> : mot))}</span>;
}

// `groupes` : [{ nom, fiches: [{ fiche, extraits? }] }]. `demande` : mots cherchés, surlignés.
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
              {estOuverte && <Fiche fiche={fiche} onCorrige={onCorrige} />}
            </li>
          );
        })}
      </ul>
    </section>
  ));
}
