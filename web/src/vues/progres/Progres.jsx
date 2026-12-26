// Onglet Progrès : quoi travailler au prochain match, où il en est sur
// chaque critère de la grille JAD, et ce que Qwen en retient.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { CRITERES } from '../../regles.js';
import { useReponses } from '../../reponses.js';
import { useRetour } from '../../retour.js';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import AGarder from '../claude/AGarder.jsx';
import Discussion from '../claude/Discussion.jsx';
import GrilleSaison from '../grille/GrilleSaison.jsx';
import Memoire from './Memoire.jsx';
import Priorites from './Priorites.jsx';

export default function Progres({ matchs, suivi, grand, onModifie }) {
  const [progres, setProgres] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [ajouts, setAjouts] = useState(0); // relit ce qui a été retenu

  const discussion = useReponses(api.discussion, 'saison');

  const relire = useCallback(() => {
    api.progres().then((p) => { setProgres(p); setErreur(null); }).catch((e) => setErreur(e.message));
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
            <Discussion discussion={discussion} sujet="saison" titre="Le point sur la saison"
              premiere={{ question: 'Fais le point sur ma saison et aide-moi à préparer mon prochain match.', invite: 'Faire le point avec' }}
              refaire={{ question: 'Refais le point sur ma saison.', invite: 'Refaire le point avec' }}>
              <AGarder discussion={discussion} action={{ nom: 'Garder', garder: true }} onFait={toutRelire} />
            </Discussion>
          </div>
          <div>
            <section>
              <h2>Où vous en êtes</h2>
              <p className="explication">Grille JAD, d'après vos trois derniers matchs notés. Touchez un critère pour savoir pourquoi.</p>
              <GrilleSaison criteres={CRITERES} matchs={matchs} suivi={suivi} versTheme />
            </section>
            <Memoire key={ajouts} debriefs={progres.debriefsRetenus} />
          </div>
        </div>
      )}
    </div>
  );
}
