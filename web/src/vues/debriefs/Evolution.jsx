// Évaluations d'un thème, du plus ancien match débriefé au plus récent. Une case
// par match, grise si le thème n'a pas été évalué : les thèmes se comparent d'une ligne à l'autre.
import { EVALUATIONS, jourCourt, nomDom, nomExt } from '../../regles.js';
import { CLASSES_EVALUATION } from './Evaluation.jsx';

export default function Evolution({ matchs, debriefs }) {
  return (
    <span className="evolution">
      {matchs.filter((m) => m.debriefe).map((m) => {
        const evaluation = debriefs.find((d) => d.match_id === m.id)?.evaluation;
        const note = evaluation ? EVALUATIONS[evaluation - 1].toLowerCase() : 'pas évalué';
        const texte = `${jourCourt(m.date)}, ${nomDom(m)} - ${nomExt(m)} : ${note}`;
        return <span key={m.id} className={evaluation ? CLASSES_EVALUATION[evaluation] : ''} role="img" aria-label={texte} title={texte} />;
      })}
    </span>
  );
}
