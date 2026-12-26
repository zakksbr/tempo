// Séries de questions : une page d'accueil, puis les questions une à une, puis le résultat.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { accord } from '../../nombres.js';
import { preparer } from '../../quiz.js';
import { Chargement } from '../Logo.jsx';
import Question from './Question.jsx';

const MOTS = { juste: 'juste', autre: 'Autre série', refaire: 'Refaire ces questions' };

function Fin({ serie, resultats, mots, onRefaire, onFermer }) {
  const ratees = serie.filter((q) => !resultats[q.id]);
  return (
    <div className="quiz fin-quiz">
      <p className="score">{accord(serie.length - ratees.length, mots.juste)} sur {serie.length}</p>
      <button type="button" className="bouton" onClick={onFermer}>{mots.autre}</button>
      {ratees.length > 0 && (
        <>
          <h2>À revoir</h2>
          <ul>{ratees.map((q) => <li key={q.id}><strong>{q.question}</strong>{q.bonne}</li>)}</ul>
          <button type="button" className="action" onClick={() => onRefaire(ratees)}>{mots.refaire}</button>
        </>
      )}
    </div>
  );
}

// `retenir(question)` : celles de cette page. `Accueil` reçoit { questions, onCommencer }, `Vue` montre
// une question.
export default function Series({ retenir, Accueil, Vue = Question, mots = MOTS }) {
  const [questions, setQuestions] = useState(null);
  const [serie, setSerie] = useState(null);
  const [n, setN] = useState(0);
  const [resultats, setResultats] = useState({}); // { idQuestion: juste }
  const [erreur, setErreur] = useState(null);
  const relire = useCallback(() => api.quiz().then((l) => { setQuestions(l.filter(retenir)); setErreur(null); }).catch((e) => setErreur(e.message)), [retenir]);
  useEffect(() => { relire(); }, [relire]);

  function commencer(nouvelle) {
    setSerie(nouvelle);
    setN(0);
    setResultats({});
  }
  function fermer() {
    setSerie(null);
    relire();
  }
  function noter(q, juste, choisi) {
    setResultats((r) => ({ ...r, [q.id]: juste }));
    api.repondre(q.id, juste, choisi).then(() => setErreur(null)).catch((e) => setErreur(e.message));
  }

  if (!questions) return erreur ? <p className="erreur">Serveur injoignable : {erreur}</p> : <Chargement />;
  if (!serie) return <Accueil questions={questions} onCommencer={commencer} />;
  if (n >= serie.length) {
    // une question refaite garde l'ordre des choix d'origine, le bon en premier
    const refaire = (ratees) => commencer(preparer(ratees.map((r) => questions.find((q) => q.id === r.id))));
    return <Fin serie={serie} resultats={resultats} mots={mots} onRefaire={refaire} onFermer={fermer} />;
  }
  const q = serie[n];
  return (
    <div className="quiz">
      <div className="avancee">
        <span>{n + 1} sur {serie.length}</span>
        <button type="button" className="action" onClick={fermer}>Arrêter</button>
      </div>
      {erreur && <p className="erreur">Réponse non enregistrée : {erreur}</p>}
      <Vue key={`${n}-${q.id}`} question={q} derniere={n === serie.length - 1} onRepondu={(juste, choisi) => noter(q, juste, choisi)} onSuivante={() => setN(n + 1)} />
    </div>
  );
}
