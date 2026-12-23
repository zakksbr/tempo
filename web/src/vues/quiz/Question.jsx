// Une question : les choix, puis la réponse expliquée et sa source. Sans choix, la question est
// ouverte : l'arbitre répond de tête, lit la réponse et dit s'il l'avait.
import { useEffect, useRef, useState } from 'react';
import Texte from '../fiches/Texte.jsx';

function Reponses({ question, choisi, onChoisir }) {
  const classe = (c) => (c === question.bonne ? 'bonne' : c === choisi ? 'fausse' : undefined);
  return (
    <ul className="reponses">
      {question.choix.map((c) => (
        <li key={c}>
          <button type="button" className={choisi ? classe(c) : undefined} disabled={choisi != null} onClick={() => onChoisir(c)}>
            {c}
            {choisi && c === question.bonne && <em>Bonne réponse</em>}
            {choisi === c && c !== question.bonne && <em>Votre réponse</em>}
          </button>
        </li>
      ))}
    </ul>
  );
}

// `onRepondu(juste)` dès la réponse, `onSuivante()` pour continuer.
export default function Question({ question, derniere, onRepondu, onSuivante }) {
  const [choisi, setChoisi] = useState(null);
  const [montree, setMontree] = useState(false);
  const titre = useRef(null);
  useEffect(() => { titre.current.focus({ preventScroll: true }); window.scrollTo(0, 0); }, []);
  const ouverte = question.choix.length === 0;

  function choisir(c) {
    setChoisi(c);
    setMontree(true);
    onRepondu(c === question.bonne);
  }
  function corriger(juste) {
    onRepondu(juste);
    onSuivante();
  }

  return (
    <div className="question">
      <h2 ref={titre} tabIndex={-1}>{question.question}</h2>
      {!ouverte && <Reponses question={question} choisi={choisi} onChoisir={choisir} />}
      {ouverte && !montree && <button type="button" className="bouton" onClick={() => setMontree(true)}>Voir la réponse</button>}
      {montree && <div role="status"><Texte texte={`${question.explication}\n\nSource : ${question.source}`} /></div>}
      {montree && !ouverte && <button type="button" className="bouton" onClick={onSuivante}>{derniere ? 'Voir le résultat' : 'Question suivante'}</button>}
      {montree && ouverte && (
        <div className="auto-correction">
          <button type="button" onClick={() => corriger(false)}>Je ne l'avais pas</button>
          <button type="button" onClick={() => corriger(true)}>Je l'avais</button>
        </div>
      )}
    </div>
  );
}
