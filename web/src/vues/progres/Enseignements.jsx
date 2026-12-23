// Conclusions tirées avec Claude, que Qwen relit pour son résumé. Absent tant qu'il n'y en a pas.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useRetour } from '../../retour.js';

export default function Enseignements() {
  const [liste, setListe] = useState([]);
  const [erreur, setErreur] = useState(null);
  const suivre = useCallback((promesse) => promesse.then(setListe).catch((e) => setErreur(e.message)), []);
  const relire = useCallback(() => { suivre(api.enseignements()); }, [suivre]);
  useEffect(relire, [relire]);
  useRetour(relire);

  if (liste.length === 0) return null;
  return (
    <section>
      <h2>Retenu avec Claude</h2>
      <p className="explication">Qwen s'en sert pour son résumé.</p>
      {erreur && <p className="erreur">{erreur}</p>}
      <ul className="enseignements">
        {liste.toReversed().map((e) => (
          <li key={e.id}>
            <span>{e.texte}</span>
            <button type="button" className="action" aria-label={`Oublier : ${e.texte}`} onClick={() => suivre(api.oublier(e.id))}>Oublier</button>
          </li>
        ))}
      </ul>
    </section>
  );
}
