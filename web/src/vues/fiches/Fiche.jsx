// Une fiche ouverte : son schéma, son texte, et de quoi le corriger.
import { useState } from 'react';
import { api } from '../../api.js';
import ZoneTexte from '../ZoneTexte.jsx';
import Texte from './Texte.jsx';

// `onFerme(change)` : corrigée ou non.
export function Correction({ fiche, onFerme }) {
  const [texte, setTexte] = useState(fiche.texte);
  const [erreur, setErreur] = useState(null);
  const enregistrer = () => api.corrigerFiche(fiche.id, texte).then(() => onFerme(true)).catch((e) => setErreur(e.message));
  return (
    <div className="correction-fiche">
      <ZoneTexte rows={6} maxLength={20000} valeur={texte} onChange={setTexte} aria-label={`Texte, ${fiche.titre}`} />
      {erreur && <p className="erreur">{erreur}</p>}
      <div>
        <button type="button" className="action" onClick={() => onFerme(false)}>Annuler</button>
        <button type="button" className="action fort" disabled={!texte.trim()} onClick={enregistrer}>Enregistrer</button>
      </div>
    </div>
  );
}

export default function Fiche({ fiche, onCorrige }) {
  const [enCorrection, setEnCorrection] = useState(false);
  const schema = api.lienSchema(fiche.id);
  return (
    <div className="fiche">
      {fiche.avecSchema && <a href={schema} target="_blank" rel="noreferrer"><img src={schema} alt={`Schéma, ${fiche.titre}`} /></a>}
      {enCorrection
        ? <Correction fiche={fiche} onFerme={(change) => { setEnCorrection(false); if (change) onCorrige(); }} />
        : (
          <>
            <Texte texte={fiche.texte} />
            <button type="button" className="action" onClick={() => setEnCorrection(true)}>Modifier</button>
          </>
        )}
    </div>
  );
}
