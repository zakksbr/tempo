// Une demande à Claude ou à Qwen, sa réponse, et de quoi y revenir, avec l'un ou l'autre.
import { useState } from 'react';
import { api } from '../../api.js';
import { useBrouillon } from '../../brouillons.js';
import { enAttente } from '../../reponses.js';
import Paragraphes from '../Paragraphes.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import Attente from './Attente.jsx';
import Choix from './Choix.jsx';

function Signature({ echange: e }) {
  if (e.par !== 'qwen') return null;
  return <p className="precision">Écrit par Qwen{e.choix === 'claude' && ', Claude n\'était pas disponible'}.</p>;
}

function Echange({ echange: e, demandes, onArreter }) {
  return (
    <article className="echange">
      {!demandes.includes(e.question) && <p className="question">{e.question}</p>}
      {enAttente(e) && <Attente reponse={e} onArreter={onArreter} />}
      {e.etat === 'echec' && <p className="erreur">Pas de réponse : {e.erreur}.</p>}
      {e.reponse && <><Paragraphes texte={e.reponse} /><Signature echange={e} /></>}
    </article>
  );
}

function Revenir({ sujet, branche, refaire, onDemander }) {
  const [texte, setTexte] = useBrouillon(`discussion-${sujet}`);
  const message = texte.trim();
  const envoyer = async (choix) => {
    if (await onDemander(message || refaire.question, choix)) setTexte('');
  };
  return (
    <div className="revenir">
      <ZoneTexte rows={1} maxLength={4000} valeur={texte} onChange={setTexte} aria-label="Corriger ou demander" placeholder="Corriger, compléter, demander" />
      <Choix titre={message ? 'Envoyer à' : refaire.invite} branche={branche} onChoisir={envoyer} />
    </div>
  );
}

// `discussion` : useReponses(api.discussion, sujet).
// `premiere`, `refaire` : { question, invite }, ce qui part sans rien écrire, et ce qui est écrit
// au-dessus des boutons. `principal` : le geste attendu sur cette page.
// `avant()` : à finir avant d'envoyer (saisie en cours). `children` : sous le texte.
export default function Discussion({ discussion, sujet, titre, premiere, refaire, principal, avant, children }) {
  const { branche, liste, attendue, erreur, faire } = discussion;
  const [tout, setTout] = useState(false);
  const possible = branche.claude || branche.qwen;
  const dernier = liste.at(-1);
  if (!possible && !dernier) return null;

  const debrief = liste.findLast((e) => e.debrief); // réécrit en entier à chaque échange : seul le dernier compte
  const fait = debrief ?? liste.find((e) => e.etat === 'pret');
  const demandes = [premiere.question, refaire.question];
  const demander = (texte, choix) => faire(async () => {
    await avant?.();
    await api.demander(sujet, texte, choix);
  });
  const enCours = !attendue && possible;

  return (
    <section className="discussion">
      {dernier && <h2>{titre}</h2>}
      {debrief && <><Paragraphes texte={debrief.debrief} /><Signature echange={debrief} /></>}
      {children}
      {!tout && liste.length > 1 && (
        <button type="button" className="action" onClick={() => setTout(true)}>Voir le début de la discussion</button>
      )}
      {(tout ? liste : liste.slice(-1)).map((e) => (
        <Echange key={e.id} echange={e} demandes={demandes} onArreter={() => faire(() => api.effacerEchange(e.id))} />
      ))}
      {erreur && <p className="erreur">{erreur}</p>}
      {enCours && dernier?.etat === 'echec' && (
        <Choix titre="Réessayer avec" branche={branche} onChoisir={(choix) => demander(dernier.question, choix)} />
      )}
      {enCours && dernier?.etat !== 'echec' && (fait
        ? <Revenir sujet={sujet} branche={branche} refaire={refaire} onDemander={demander} />
        : <Choix titre={premiere.invite} branche={branche} principal={principal} onChoisir={(choix) => demander(premiere.question, choix)} />)}
    </section>
  );
}
