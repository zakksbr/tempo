// Quiz : une série de dix, au choix à l'écrit, en vidéo, sur ses erreurs ou sur un thème.
import { accord } from '../../nombres.js';
import { TAILLE, composer, estCarte } from '../../quiz.js';
import Series from './Series.jsx';
import Themes from './Themes.jsx';

function Accueil({ questions, onCommencer }) {
  if (questions.length === 0) return <p className="vide">Rien ici pour l'instant.</p>;
  const ratees = questions.filter((q) => q.juste === false);
  const filmees = questions.filter((q) => q.video);
  const ecrites = questions.filter((q) => !q.video);
  return (
    <div className="quiz">
      <div className="departs">
        {ecrites.length > 0 && <button type="button" className="bouton" onClick={() => onCommencer(composer(ecrites))}>{accord(Math.min(TAILLE, ecrites.length), 'question')}</button>}
        {filmees.length > 0 && <button type="button" className="bouton" onClick={() => onCommencer(composer(filmees))}>{accord(Math.min(TAILLE, filmees.length), 'vidéo')}</button>}
      </div>
      {ratees.length > 0 && <button type="button" className="action" onClick={() => onCommencer(composer(ratees))}>Revoir mes erreurs ({ratees.length})</button>}
      <Themes titre="Par thème" mot="question" questions={questions} onCommencer={onCommencer} />
    </div>
  );
}

const horsFormation = (q) => !q.formation && !estCarte(q);

export default function Quiz() {
  return <Series retenir={horsFormation} Accueil={Accueil} />;
}
