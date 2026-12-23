// Onglet Progrès : quoi travailler au prochain match, où il en est sur
// chaque critère de la grille JAD, puis le résumé de Qwen.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { CRITERES } from '../../regles.js';
import { useRetour } from '../../retour.js';
import Entete from '../Entete.jsx';
import LienClaude from '../LienClaude.jsx';
import { Chargement } from '../Logo.jsx';
import GrilleSaison from '../grille/GrilleSaison.jsx';
import Enseignements from './Enseignements.jsx';
import PointDeQwen from './PointDeQwen.jsx';
import Priorites from './Priorites.jsx';

export default function Progres({ matchs, suivi, grand, onModifie }) {
  const [progres, setProgres] = useState(null);
  const [erreur, setErreur] = useState(null);

  const relire = useCallback(() => {
    api.progres().then(setProgres).catch((e) => setErreur(e.message));
  }, []);
  useEffect(relire, [relire]);
  useRetour(relire);

  return (
    <div className="progres">
      {grand ? <div className="titre-page"><h1>Progrès</h1><LienClaude question="Avec Tempo, fais le point sur ma saison et aide-moi à préparer mon prochain match." /></div> : <Entete titre="Progrès" />}
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {!progres && !erreur && <Chargement />}
      {progres && (
        <div className={grand ? 'deux-colonnes-egales' : undefined}>
          <Priorites priorites={progres.priorites} onIntegre={() => { relire(); onModifie(); }} />
          <div>
            <section>
              <h2>Où vous en êtes</h2>
              <p className="explication">Grille JAD, d'après vos trois derniers matchs notés. Touchez un critère pour savoir pourquoi.</p>
              <GrilleSaison criteres={CRITERES} matchs={matchs} suivi={suivi} />
            </section>
            <PointDeQwen />
            <Enseignements />
          </div>
        </div>
      )}
    </div>
  );
}
