// Tous les thèmes d'un coup d'œil : une case par match débriefé, le plus récent à droite.
import { EVALUATIONS, THEMES } from '../../regles.js';
import { CLASSES_EVALUATION } from '../debriefs/Evaluation.jsx';
import Evolution from '../debriefs/Evolution.jsx';

export default function Themes({ matchs, debriefs }) {
  return (
    <section>
      <h2>Vos thèmes, match après match</h2>
      <p className="explication">Une case par match, le plus récent à droite.</p>
      <p className="legende evolution-legende">
        {EVALUATIONS.map((nom, i) => <span key={nom}><span className={`case ${CLASSES_EVALUATION[i + 1]}`} />{nom}</span>)}
        <span><span className="case" />Pas évalué</span>
      </p>
      {THEMES.map((t) => (
        <a key={t.cle} className="theme-saison" href={`#/debriefs/themes/${t.cle}`}>
          <span>{t.nom}</span>
          <Evolution matchs={matchs} debriefs={debriefs.filter((d) => d.theme === t.cle)} />
        </a>
      ))}
    </section>
  );
}
