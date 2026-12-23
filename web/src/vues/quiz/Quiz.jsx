// Quiz : une série de dix, au choix à l'écrit, en vidéo, sur ses erreurs ou sur un thème.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { TAILLE, composer, parTheme, preparer } from '../../quiz.js';
import { Chargement } from '../Logo.jsx';
import Question from './Question.jsx';

const accord = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

function Accueil({ questions, onCommencer }) {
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
      <section className="niveau">
        <h2>Par thème</h2>
        <ul>
          {parTheme(questions).map((t) => (
            <li key={t.nom}>
              <button type="button" onClick={() => onCommencer(composer(t.questions))}>
                <span>{t.nom}</span><span className="compte">{t.vues ? `${accord(t.justes, 'juste')} sur ${t.questions.length}` : accord(t.questions.length, 'question')}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Fin({ serie, resultats, onRefaire, onFermer }) {
  const ratees = serie.filter((q) => !resultats[q.id]);
  return (
    <div className="quiz fin-quiz">
      <p className="score">{accord(serie.length - ratees.length, 'juste')} sur {serie.length}</p>
      <button type="button" className="bouton" onClick={onFermer}>Autre série</button>
      {ratees.length > 0 && (
        <>
          <h2>À revoir</h2>
          <ul>{ratees.map((q) => <li key={q.id}><strong>{q.question}</strong>{q.bonne ?? q.source}</li>)}</ul>
          <button type="button" className="action" onClick={() => onRefaire(ratees)}>Refaire ces questions</button>
        </>
      )}
    </div>
  );
}

export default function Quiz() {
  const [questions, setQuestions] = useState(null);
  const [serie, setSerie] = useState(null);
  const [n, setN] = useState(0);
  const [resultats, setResultats] = useState({}); // { idQuestion: juste }
  const [erreur, setErreur] = useState(null);
  const relire = useCallback(() => api.quiz().then((l) => { setQuestions(l); setErreur(null); }).catch((e) => setErreur(e.message)), []);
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
  function noter(q, juste) {
    setResultats((r) => ({ ...r, [q.id]: juste }));
    api.repondre(q.id, juste).then(() => setErreur(null)).catch((e) => setErreur(e.message));
  }

  if (!questions) return erreur ? <p className="erreur">Serveur injoignable : {erreur}</p> : <Chargement />;
  if (questions.length === 0) return <p className="vide">Rien ici pour l'instant.</p>;
  if (!serie) return <Accueil questions={questions} onCommencer={commencer} />;
  if (n >= serie.length) {
    // une question refaite garde l'ordre des choix d'origine, le bon en premier
    const refaire = (ratees) => commencer(preparer(ratees.map((r) => questions.find((q) => q.id === r.id))));
    return <Fin serie={serie} resultats={resultats} onRefaire={refaire} onFermer={fermer} />;
  }
  const q = serie[n];
  return (
    <div className="quiz">
      <div className="avancee">
        <span>{n + 1} sur {serie.length}</span>
        <button type="button" className="action" onClick={fermer}>Arrêter</button>
      </div>
      {erreur && <p className="erreur">Réponse non enregistrée : {erreur}</p>}
      <Question key={`${n}-${q.id}`} question={q} derniere={n === serie.length - 1} onRepondu={(juste) => noter(q, juste)} onSuivante={() => setN(n + 1)} />
    </div>
  );
}
