// Une demande à Claude ou à Qwen, sa réponse, et de quoi lui répondre.
import { useState } from 'react';
import { api } from '../../api.js';
import { enAttente } from '../../reponses.js';
import Paragraphes from '../Paragraphes.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import Attente from './Attente.jsx';
import Choix from './Choix.jsx';

function Echange({ echange: e, questionDeDepart, onArreter }) {
  return (
    <article className="echange">
      {e.question !== questionDeDepart && <p className="question">{e.question}</p>}
      {enAttente(e) && <Attente reponse={e} onArreter={onArreter} />}
      {e.etat === 'echec' && <p className="erreur">Pas de réponse : {e.erreur}.</p>}
      {e.etat === 'pret' && <Paragraphes texte={e.reponse} />}
      {e.etat === 'pret' && e.par === 'qwen' && <p className="precision">Écrit par Qwen{e.choix === 'claude' && ', Claude n\'était pas disponible'}.</p>}
    </article>
  );
}

// `discussion` : useReponses(api.discussion, sujet). `branche` : { claude, qwen }, qui peut répondre.
// `question` : celle qui part au premier appui, `invite` : ce qui est écrit au-dessus des boutons.
// `principal` : le geste attendu sur cette page.
// `avant()` : à finir avant d'envoyer (saisie en cours). `children` : sous la réponse.
export default function Discussion({ discussion, sujet, branche, titre, question, invite, principal, avant, children }) {
  const { liste, attendue, erreur, faire } = discussion;
  const [tout, setTout] = useState(false);
  const [suite, setSuite] = useState('');
  const dernier = liste.at(-1);
  const possible = branche.claude || branche.qwen;
  if (!possible && !dernier) return null;

  const demander = (texte, choix) => faire(async () => {
    await avant?.();
    await api.demander(sujet, texte, choix);
  });
  // la suite va à celui qui a été choisi, même si l'autre l'a remplacé
  const interlocuteur = branche[dernier?.choix] ? dernier.choix : undefined;
  const envoyer = async (evenement) => {
    evenement.preventDefault();
    if (await demander(suite, interlocuteur)) setSuite('');
  };

  return (
    <section className="discussion">
      {!dernier && <Choix titre={invite} branche={branche} principal={principal} onChoisir={(choix) => demander(question, choix)} />}
      {dernier && <h2>{titre}</h2>}
      {!tout && liste.length > 1 && (
        <button type="button" className="action" onClick={() => setTout(true)}>Voir le début de la discussion</button>
      )}
      {(tout ? liste : liste.slice(-1)).map((e) => (
        <Echange key={e.id} echange={e} questionDeDepart={question} onArreter={() => faire(() => api.effacerEchange(e.id))} />
      ))}
      {children}
      {erreur && <p className="erreur">{erreur}</p>}
      {dernier?.etat === 'echec' && possible && (
        <Choix titre="Réessayer avec" branche={branche} onChoisir={(choix) => demander(dernier.question, choix)} />
      )}
      {dernier?.etat === 'pret' && possible && !attendue && (
        <form onSubmit={envoyer}>
          <ZoneTexte rows={1} maxLength={4000} valeur={suite} onChange={setSuite} aria-label="Répondre" placeholder="Corriger ou demander" />
          <button type="submit" className="action fort" disabled={!suite.trim()}>Envoyer</button>
        </form>
      )}
    </section>
  );
}
