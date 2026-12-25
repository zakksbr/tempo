// Fautes : des actions filmées à juger, ce que montrent les réponses, puis de quoi apprendre à voir,
// qualifier et sanctionner.
import { accord } from '../../nombres.js';
import { useFiches } from '../../fiches.js';
import { TAILLE, bilanFautes, composer } from '../../quiz.js';
import ListeFiches, { parGroupe } from '../fiches/ListeFiches.jsx';
import Series from './Series.jsx';
import Themes from './Themes.jsx';

function Bilan({ questions }) {
  const { jugees, manquees, aTort, sanctions } = bilanFautes(questions);
  if (jugees === 0) return null;
  const erreurs = [
    manquees > 0 && `${accord(manquees, 'faute')} manquée${manquees > 1 ? 's' : ''}`,
    aTort > 0 && `${aTort} sifflée${aTort > 1 ? 's' : ''} à tort`,
    sanctions > 0 && `${accord(sanctions, 'sanction')} à revoir`,
  ].filter(Boolean);
  return <p className="explication">{accord(jugees, 'action')} jugée{jugees > 1 && 's'} : {erreurs.length > 0 ? erreurs.join(', ') : 'tout est juste'}.</p>;
}

function Accueil({ questions, onCommencer }) {
  const { fiches, erreur, relire } = useFiches();
  const siennes = fiches?.filter((f) => f.rubrique === 'formation') ?? [];
  const ratees = questions.filter((q) => q.juste === false);
  return (
    <div className="quiz fautes">
      {questions.length > 0 && (
        <div>
          <div className="departs">
            <button type="button" className="bouton" onClick={() => onCommencer(composer(questions))}>Juger {accord(Math.min(TAILLE, questions.length), 'action')}</button>
          </div>
          <Bilan questions={questions} />
          {ratees.length > 0 && <button type="button" className="action" onClick={() => onCommencer(composer(ratees))}>Revoir mes erreurs ({ratees.length})</button>}
          <Themes titre="Par geste" mot="action" questions={questions} onCommencer={onCommencer} />
          <p className="vers-matchs"><a className="action" href="#/themes/lecture">La détection des fautes dans vos matchs</a></p>
        </div>
      )}
      <div>
        {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
        <ListeFiches groupes={parGroupe(siennes)} onCorrige={relire} />
        {fiches && questions.length + siennes.length === 0 && <p className="vide">Rien ici pour l'instant.</p>}
      </div>
    </div>
  );
}

const enFormation = (q) => q.formation;

export default function Fautes() {
  return <Series retenir={enFormation} Accueil={Accueil} />;
}
