// Ce que Qwen retient des débriefs validés, écrits par Claude ou par lui.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useRetour } from '../../retour.js';

function resume(n) {
  if (n === 0) return 'Il apprend de chaque débrief que vous validez.';
  return `${n > 1 ? `${n} débriefs validés` : 'Un débrief validé'}. Il les relit avant d'écrire, pour noter et écrire à votre façon.`;
}

export default function Memoire({ debriefs }) {
  const [conclusions, setConclusions] = useState([]);
  const [erreur, setErreur] = useState(null);
  const suivre = useCallback((promesse) => promesse.then((liste) => { setConclusions(liste); setErreur(null); }).catch((e) => setErreur(e.message)), []);
  const relire = useCallback(() => { suivre(api.enseignements()); }, [suivre]);
  useEffect(relire, [relire]);
  useRetour(relire);

  return (
    <section>
      <h2>Ce que Qwen retient</h2>
      <p className="explication">{resume(debriefs)}</p>
      {erreur && <p className="erreur">{erreur}</p>}
      <ul className="enseignements">
        {conclusions.toReversed().map((e) => (
          <li key={e.id}>
            <span>{e.texte}</span>
            <button type="button" className="action" aria-label={`Oublier : ${e.texte}`} onClick={() => suivre(api.oublier(e.id))}>Oublier</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
