// Rapports d'après-match : ce que l'arbitre a vu, mis au propre par Qwen, relu puis
// copié vers le portail. Le texte retouché est enregistré tout seul.
import { useState } from 'react';
import { api } from '../../api.js';
import { useEnregistrement } from '../../enregistrement.js';
import { enCours, useRedactions } from '../../redactions.js';
import EtatEnregistrement from '../EtatEnregistrement.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import Attente from './Attente.jsx';
import AVerifier from './AVerifier.jsx';

const COULEURS = { J: 'jaune', R: 'rouge', B: 'blanc' };

function Rapport({ r, faire }) {
  const [texte, setTexte] = useState(r.resultat.texte);
  const [copie, setCopie] = useState(false);
  const { noter, etat, reessayer } = useEnregistrement((valeur) => api.relireRedaction(r.id, { texte: valeur }));
  const trous = texte.match(/\[à préciser/gi)?.length ?? 0;

  async function copier() {
    await navigator.clipboard.writeText(texte);
    setCopie(true);
  }

  function supprimer() {
    if (window.confirm('Supprimer ce rapport ?')) faire(() => api.effacerRedaction(r.id));
  }

  return (
    <>
      <ZoneTexte rows={6} maxLength={10000} valeur={texte} aria-label={`Rapport, ${r.titre}`}
        onChange={(t) => { setTexte(t); setCopie(false); noter(t); }} />
      {trous > 0 && <p className="a-verifier">{trous > 1 ? `${trous} informations manquent` : 'Une information manque'}, à compléter entre crochets.</p>}
      <AVerifier nombres={r.resultat.aVerifier} />
      <EtatEnregistrement etat={etat} reessayer={reessayer} />
      <div className="boutons">
        <button type="button" className="action danger" onClick={supprimer}>Supprimer</button>
        <button type="button" className="action fort" onClick={copier}>{copie ? 'Copié' : 'Copier'}</button>
      </div>
    </>
  );
}

export default function Rapports({ m, timeline }) {
  const { redacteur, redactions, erreur, faire } = useRedactions(m.id, 'rapport');
  const cartons = timeline.filter((l) => l.type === 'carton');
  const [sujet, setSujet] = useState(String(cartons.find((l) => l.couleur === 'R')?.id ?? ''));
  const [faits, setFaits] = useState('');
  if (!redacteur && redactions.length === 0) return null;

  async function demander(e) {
    e.preventDefault();
    const accepte = await faire(() => api.rediger(m.id, { type: 'rapport', evenement: sujet ? Number(sujet) : null, faits }));
    if (accepte) setFaits('');
  }

  return (
    <section className="redaction rapports">
      <h2>Rapport</h2>
      {redactions.map((r) => (
        <article key={r.id} className="proposition">
          <h3>{r.titre}</h3>
          {enCours(r) || r.etat === 'echec' ? <Attente redaction={r} faire={faire} /> : <Rapport key={r.fini_le} r={r} faire={faire} />}
        </article>
      ))}
      {redacteur && (
        <form className="proposition" onSubmit={demander}>
          <label className="motif"><span>Sujet</span>
            <select value={sujet} onChange={(e) => setSujet(e.target.value)}>
              {cartons.map((l) => (
                <option key={l.id} value={l.id}>{`${l.min} ${COULEURS[l.couleur]}, n° ${l.num ?? '?'} ${[m.equipe_dom, m.equipe_ext][l.eq]}`}</option>
              ))}
              <option value="">Incident ou observations</option>
            </select></label>
          <ZoneTexte rows={4} maxLength={5000} valeur={faits} onChange={setFaits} required aria-label="Ce que vous avez vu"
            placeholder="L'endroit, l'action, ce que vous avez vu, la réaction du joueur, la reprise du jeu. Des numéros, aucun nom." />
          {erreur && <p className="erreur">{erreur}</p>}
          <div className="boutons"><button type="submit" className="action fort" disabled={!faits.trim()}>Rédiger avec Qwen</button></div>
        </form>
      )}
    </section>
  );
}
