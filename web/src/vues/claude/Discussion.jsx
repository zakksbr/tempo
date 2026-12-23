// « Demander à Claude » : la question part d'un appui, la réponse s'écrit ici. On peut
// répondre à la suite, et ajouter à Tempo ce que Claude propose.
import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { enReponse, useDiscussion } from '../../discussion.js';
import { depuis } from '../../regles.js';
import { Logo } from '../Logo.jsx';
import Paragraphes from '../Paragraphes.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import Proposition from './Proposition.jsx';

function Attente({ echange, onArreter }) {
  const [, avancer] = useState(0);
  useEffect(() => {
    const minuterie = setInterval(() => avancer((n) => n + 1), 1000);
    return () => clearInterval(minuterie);
  }, []);
  return (
    <div className="attente" role="status">
      <Logo taille={32} anime />
      <p>{echange.debut_le ? `Claude lit Tempo et répond, ${depuis(echange.debut_le)}.` : 'Claude finit une autre réponse.'}</p>
      <button type="button" className="action" onClick={onArreter}>Arrêter</button>
    </div>
  );
}

function Echange({ echange: e, questionDeDepart, faire, onAjoute }) {
  const effacer = () => faire(() => api.effacerEchange(e.id));
  return (
    <article className="echange">
      {e.question !== questionDeDepart && <p className="question">{e.question}</p>}
      {enReponse(e) && <Attente echange={e} onArreter={effacer} />}
      {e.etat === 'echec' && <p className="erreur">Pas de réponse : {e.erreur}.</p>}
      {e.etat === 'pret' && <Paragraphes texte={e.reponse} />}
      {e.propositions.map((p, n) => (
        <Proposition key={n} proposition={p}
          onAjouter={() => faire(() => api.ajouterProposition(e.id, n)).then((ajout) => ajout && onAjoute(ajout))} />
      ))}
    </article>
  );
}

// `question` : celle qui part au premier appui. `onAjoute(ajout)` : une proposition a été ajoutée à Tempo.
export default function Discussion({ sujet, question, onAjoute }) {
  const { branche, echanges, attendue, erreur, faire } = useDiscussion(sujet);
  const [tout, setTout] = useState(false);
  const [suite, setSuite] = useState('');
  if (!branche && echanges.length === 0) return null;

  const demander = (texte) => faire(() => api.demanderAClaude(sujet, texte));
  const envoyer = async (evenement) => {
    evenement.preventDefault();
    if (await demander(suite)) setSuite('');
  };
  const visibles = tout ? echanges : echanges.slice(-1);
  const dernier = echanges.at(-1);

  return (
    <section className="discussion">
      {!dernier && <button type="button" className="demander" onClick={() => demander(question)}>Demander à Claude</button>}
      {dernier && <h2>Claude</h2>}
      {visibles.length < echanges.length && (
        <button type="button" className="action" onClick={() => setTout(true)}>Voir le début de la discussion</button>
      )}
      {visibles.map((e) => <Echange key={e.id} echange={e} questionDeDepart={question} faire={faire} onAjoute={onAjoute} />)}
      {erreur && <p className="erreur">{erreur}</p>}
      {dernier?.etat === 'echec' && branche && (
        <button type="button" className="action" onClick={() => demander(dernier.question)}>Réessayer</button>
      )}
      {dernier?.etat === 'pret' && branche && !attendue && (
        <form onSubmit={envoyer}>
          <ZoneTexte rows={1} maxLength={4000} valeur={suite} onChange={setSuite} aria-label="Répondre à Claude" placeholder="Répondre à Claude" />
          <button type="submit" className="action fort" disabled={!suite.trim()}>Envoyer</button>
        </form>
      )}
    </section>
  );
}
