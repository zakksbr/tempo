// Cartes de révision : vingt au hasard, celles à revoir, ou un paquet entier. Les paquets sont rangés
// par rayon.
import { accord } from '../../nombres.js';
import { composer, estCarte } from '../../quiz.js';
import Series from '../quiz/Series.jsx';
import Themes from '../quiz/Themes.jsx';
import Carte from './Carte.jsx';

const MELANGE = 20;
const MOTS = { juste: 'sue', autre: 'Autre paquet', refaire: 'Refaire ces cartes' };
const toutes = (cartes) => composer(cartes, cartes.length);

function Accueil({ questions: cartes, onCommencer }) {
  if (cartes.length === 0) return <p className="vide">Rien ici pour l'instant.</p>;
  const aRevoir = cartes.filter((c) => c.juste === false);
  return (
    <div className="quiz paquets">
      <div className="departs">
        <button type="button" className="bouton" onClick={() => onCommencer(composer(cartes, MELANGE))}>Réviser {accord(Math.min(MELANGE, cartes.length), 'carte')}</button>
        {aRevoir.length > 0 && <button type="button" className="action" onClick={() => onCommencer(toutes(aRevoir))}>À revoir ({aRevoir.length})</button>}
      </div>
      <div className="rayons">
        {[...Map.groupBy(cartes, (c) => c.groupe)].map(([rayon, siennes]) => (
          <Themes key={rayon} titre={rayon} mot="carte" juste="sue" questions={siennes} onCommencer={onCommencer} choisir={toutes} />
        ))}
      </div>
    </div>
  );
}

export default function Cartes() {
  return <Series retenir={estCarte} Accueil={Accueil} Vue={Carte} mots={MOTS} />;
}
