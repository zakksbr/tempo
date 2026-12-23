// Onglet Progrès : quoi travailler au prochain match, où il en est sur
// chaque critère de la grille JAD, puis le résumé de Qwen.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { CRITERES } from '../../regles.js';
import { useRetour } from '../../retour.js';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import Discussion from '../claude/Discussion.jsx';
import GrilleSaison from '../grille/GrilleSaison.jsx';
import Enseignements from './Enseignements.jsx';
import PointDeQwen from './PointDeQwen.jsx';
import Priorites from './Priorites.jsx';

export default function Progres({ matchs, suivi, grand, onModifie }) {
  const [progres, setProgres] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [ajouts, setAjouts] = useState(0); // relit ce qui a été retenu

  const relire = useCallback(() => {
    api.progres().then(setProgres).catch((e) => setErreur(e.message));
  }, []);
  useEffect(relire, [relire]);
  useRetour(relire);
  const toutRelire = () => { relire(); onModifie(); setAjouts((n) => n + 1); };

  return (
    <div className="progres">
      {grand ? <h1>Progrès</h1> : <Entete titre="Progrès" />}
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {!progres && !erreur && <Chargement />}
      {progres && (
        <div className={grand ? 'deux-colonnes-egales' : undefined}>
          <div>
            <Priorites priorites={progres.priorites} onIntegre={toutRelire} />
            <Discussion sujet="saison" question="Fais le point sur ma saison et aide-moi à préparer mon prochain match." onAjoute={toutRelire} />
          </div>
          <div>
            <section>
              <h2>Où vous en êtes</h2>
              <p className="explication">Grille JAD, d'après vos trois derniers matchs notés. Touchez un critère pour savoir pourquoi.</p>
              <GrilleSaison criteres={CRITERES} matchs={matchs} suivi={suivi} />
            </section>
            <PointDeQwen />
            <Enseignements key={ajouts} />
          </div>
        </div>
      )}
    </div>
  );
}
