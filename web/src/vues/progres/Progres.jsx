// Onglet Progrès : quoi travailler au prochain match, les thèmes match après match,
// puis le résumé de Qwen.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import PointDeQwen from './PointDeQwen.jsx';
import Priorites from './Priorites.jsx';
import Themes from './Themes.jsx';

export default function Progres({ matchs, suivi, grand, onModifie }) {
  const [progres, setProgres] = useState(null);
  const [erreur, setErreur] = useState(null);

  const relire = useCallback(() => {
    api.progres().then(setProgres).catch((e) => setErreur(e.message));
  }, []);
  useEffect(relire, [relire]);

  return (
    <div className="progres">
      {grand ? <h1>Progrès</h1> : <Entete titre="Progrès" />}
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {!progres && !erreur && <Chargement />}
      {progres && (
        <div className={grand ? 'deux-colonnes-egales' : undefined}>
          <Priorites priorites={progres.priorites} onIntegre={() => { relire(); onModifie(); }} />
          <div>
            <Themes matchs={matchs} debriefs={suivi.debriefs} />
            <PointDeQwen />
          </div>
        </div>
      )}
    </div>
  );
}
