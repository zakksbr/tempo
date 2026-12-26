// Une question : les choix, puis la réponse expliquée et sa source. Avec une vidéo, les choix
// n'apparaissent qu'à la fin de l'action. Sans choix, la question est ouverte : l'arbitre répond
// de tête, lit la réponse et dit s'il l'avait.
import { useEffect, useRef, useState } from 'react';
import Texte, { insecable } from '../fiches/Texte.jsx';
import Video from './Video.jsx';

const DELAI_FFF = 'La FFF en laisse 5.';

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

// `onRepondu(juste, choisi)` dès la réponse, `onSuivante()` pour continuer.
export default function Question({ question, derniere, onRepondu, onSuivante }) {
  const [choisi, setChoisi] = useState(null);
  const [montree, setMontree] = useState(false);
  const [poseeLe, setPoseeLe] = useState(question.video ? null : Date.now()); // null : l'action se joue encore
  const [secondes, setSecondes] = useState(null);
  const [panne, setPanne] = useState(false);
  const titre = useRef(null);
  useEffect(() => { titre.current.focus({ preventScroll: true }); window.scrollTo(0, 0); }, []);
  const ouverte = question.choix.length === 0;

  function choisir(c) {
    setChoisi(c);
    if (question.video && !panne) setSecondes(Math.max(1, Math.round((Date.now() - poseeLe) / 1000)));
    setMontree(true);
    onRepondu(c === question.bonne, c);
  }
  function poser() {
    setPoseeLe((deja) => deja ?? Date.now());
  }
  function signalerPanne() {
    setPanne(true);
    poser();
  }
  function corriger(juste) {
    onRepondu(juste);
    onSuivante();
  }

  return (
    <div className="question">
      <h2 ref={titre} tabIndex={-1}>{insecable(question.question)}</h2>
      {question.video && !panne && (
        <Video video={question.video} debut={question.debut} arret={question.arret} expliquer={choisi != null} onArret={poser} onPanne={signalerPanne} />
      )}
      {panne && <p className="erreur">La vidéo ne se charge pas. <a href={`https://www.youtube.com/watch?v=${question.video}`} target="_blank" rel="noreferrer">L'ouvrir sur YouTube</a></p>}
      {!ouverte && poseeLe && <Reponses question={question} choisi={choisi} onChoisir={choisir} />}
      {ouverte && !montree && <button type="button" className="bouton" onClick={() => setMontree(true)}>Voir la réponse</button>}
      {secondes && <p className="delai">Répondu en {secondes} s. {!question.formation && DELAI_FFF}</p>}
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
