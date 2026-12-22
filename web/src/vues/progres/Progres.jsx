// Onglet Progrès : ce qui ressort de la saison, calculé par le serveur, puis le point de Qwen.
import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import Observations from './Observations.jsx';
import PhysiqueParMatch from './PhysiqueParMatch.jsx';
import PointDeQwen from './PointDeQwen.jsx';

const GROUPES = [
  ['À travailler', ['frein', 'recul']],
  ['Ce qui avance', ['progres', 'acquis']],
  ['À savoir', ['fait']],
];

export default function Progres({ matchs, grand }) {
  const [progres, setProgres] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    api.progres().then(setProgres).catch((e) => setErreur(e.message));
  }, []);

  const groupe = ([titre, sens]) => (
    <Observations key={titre} titre={titre} matchs={matchs} observations={progres.observations.filter((o) => sens.includes(o.sens))} />
  );
  return (
    <div className="progres">
      {grand ? <h1>Progrès</h1> : <Entete titre="Progrès" />}
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {!progres && !erreur && <Chargement />}
      {progres?.observations.length === 0 && <p className="vide">Les tendances apparaîtront après quelques matchs débriefés.</p>}
      {progres?.observations.length > 0 && (
        <div className={grand ? 'deux-colonnes-egales' : undefined}>
          <div>{GROUPES.slice(0, 2).map(groupe)}<PointDeQwen /></div>
          <div><PhysiqueParMatch physique={progres.physique} matchs={matchs} />{groupe(GROUPES[2])}</div>
        </div>
      )}
    </div>
  );
}
