// Rapports d'après-match : ce que l'arbitre a vu, mis au propre par Claude ou Qwen, relu puis
// copié vers le portail. Le texte retouché est enregistré tout seul.
import { useState } from 'react';
import { api } from '../../api.js';
import { useBrouillon } from '../../brouillons.js';
import { useEnregistrement } from '../../enregistrement.js';
import { enAttente, useReponses } from '../../reponses.js';
import EtatEnregistrement from '../EtatEnregistrement.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import Attente from '../claude/Attente.jsx';
import Choix from '../claude/Choix.jsx';

const COULEURS = { J: 'jaune', R: 'rouge', B: 'blanc' };

// Nombres écrits dans le brouillon qui ne viennent ni des notes ni du match.
function AVerifier({ nombres }) {
  if (nombres.length === 0) return null;
  return <p className="a-verifier">À vérifier : {nombres.join(', ')} {nombres.length > 1 ? 'ne figurent' : 'ne figure'} pas dans vos notes.</p>;
}

function Echec({ r, branche, faire }) {
  return (
    <div className="attente">
      <p className="erreur">Brouillon raté : {r.erreur}.</p>
      <Choix titre="Réessayer avec" branche={branche} onChoisir={(choix) => faire(() => api.relancerRapport(r.id, choix))} />
      <button type="button" className="action" onClick={() => faire(() => api.effacerRapport(r.id))}>Abandonner</button>
    </div>
  );
}

function Rapport({ r, faire }) {
  const [texte, setTexte] = useState(r.resultat.texte);
  const [copie, setCopie] = useState(false);
  const { noter, etat, reessayer } = useEnregistrement((valeur) => api.retoucherRapport(r.id, valeur));
  const trous = texte.match(/\[à préciser/gi)?.length ?? 0;

  async function copier() {
    await navigator.clipboard.writeText(texte);
    setCopie(true);
    noter(texte); // copié, donc relu : il servira de modèle
  }

  function supprimer() {
    if (window.confirm('Supprimer ce rapport ?')) faire(() => api.effacerRapport(r.id));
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
  const { branche, liste, erreur, faire } = useReponses(api.rapports, m.id);
  const possible = branche.claude || branche.qwen;
  const cartons = timeline.filter((l) => l.type === 'carton');
  const [sujet, setSujet] = useState(String(cartons.find((l) => l.couleur === 'R')?.id ?? ''));
  const [faits, setFaits] = useBrouillon(`rapport-${m.id}`);
  if (!possible && liste.length === 0) return null;

  async function demander(choix) {
    const accepte = await faire(() => api.rediger(m.id, { evenement: sujet ? Number(sujet) : null, faits, choix }));
    if (accepte) setFaits('');
  }

  return (
    <section className="rapports">
      <h2>Rapport</h2>
      {liste.map((r) => (
        <article key={r.id} className="proposition">
          <h3>{r.titre}</h3>
          {enAttente(r) && <Attente reponse={r} onArreter={() => faire(() => api.effacerRapport(r.id))} />}
          {r.etat === 'echec' && <Echec r={r} branche={branche} faire={faire} />}
          {r.etat === 'pret' && <Rapport key={r.fini_le} r={r} faire={faire} />}
        </article>
      ))}
      {possible && (
        <div className="proposition">
          <label className="motif"><span>Sujet</span>
            <select value={sujet} onChange={(e) => setSujet(e.target.value)}>
              {cartons.map((l) => (
                <option key={l.id} value={l.id}>{`${l.min} ${COULEURS[l.couleur]}, n° ${l.num ?? '?'} ${[m.equipe_dom, m.equipe_ext][l.eq]}`}</option>
              ))}
              <option value="">Incident ou observations</option>
            </select></label>
          <ZoneTexte rows={4} maxLength={5000} valeur={faits} onChange={setFaits} aria-label="Ce que vous avez vu"
            placeholder="L'endroit, l'action, ce que vous avez vu, la réaction du joueur, la reprise du jeu. Des numéros, aucun nom." />
          {erreur && <p className="erreur">{erreur}</p>}
          <Choix titre="Rédiger avec" branche={branche} disabled={!faits.trim()} onChoisir={demander} />
        </div>
      )}
    </section>
  );
}
