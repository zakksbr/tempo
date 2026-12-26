// Une carte de révision : la question au recto, la réponse et sa source au verso. L'arbitre répond de
// tête, retourne la carte, puis dit s'il savait.
import { useEffect, useRef, useState } from 'react';
import Texte, { insecable } from '../fiches/Texte.jsx';

// `onRepondu(sue)`, puis `onSuivante()` pour passer à la carte d'après.
export default function Carte({ question: carte, onRepondu, onSuivante }) {
  const [retournee, setRetournee] = useState(false);
  const titre = useRef(null);
  useEffect(() => { titre.current.focus({ preventScroll: true }); window.scrollTo(0, 0); }, []);

  function repondre(sue) {
    onRepondu(sue);
    onSuivante();
  }

  return (
    <div className="question">
      <div className={retournee ? 'carte verso' : 'carte recto'} key={retournee ? 'verso' : 'recto'} onClick={retournee ? undefined : () => setRetournee(true)}>
        <h2 ref={titre} tabIndex={-1}>{insecable(carte.question)}</h2>
        {retournee && <div role="status"><Texte texte={`${carte.explication}\n\nSource : ${carte.source}`} /></div>}
      </div>
      {retournee
        ? (
          <div className="auto-correction">
            <button type="button" onClick={() => repondre(false)}>À revoir</button>
            <button type="button" onClick={() => repondre(true)}>Je savais</button>
          </div>
        )
        : <button type="button" className="bouton" onClick={() => setRetournee(true)}>Retourner la carte</button>}
    </div>
  );
}
