// Notes à chaud rangées par thème par Qwen. Chaque proposition est relue, corrigée, changée de
// thème ou coupée en deux, puis ajoutée au débrief ou ignorée. Ce qui est tapé est gardé avec le
// brouillon, mais rien n'entre dans le débrief sans un geste.
// Ce qui est gardé sert d'exemple à Qwen pour les matchs suivants.
import { useState } from 'react';
import { api } from '../../api.js';
import { enCours, useRedactions } from '../../redactions.js';
import { useEnregistrement } from '../../enregistrement.js';
import { EVALUATIONS, THEMES } from '../../regles.js';
import EtatEnregistrement from '../EtatEnregistrement.jsx';
import Segments from '../Segments.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import Attente from './Attente.jsx';
import AVerifier from './AVerifier.jsx';

function Proposition({ redactionId, propose: p, debriefs, onGarder, onCouper, onIgnorer }) {
  const [saisie, setSaisie] = useState(p.saisie ?? { theme: p.theme, evaluation: null, constat: p.constat, a_travailler: p.a_travailler });
  const { noter, etat, reessayer } = useEnregistrement((valeur) => api.relireRedaction(redactionId, { modifier: { ...valeur, n: p.n, version: p.version } }));
  const changer = (changement) => {
    const suivante = { ...saisie, ...changement };
    setSaisie(suivante);
    noter(suivante);
  };

  const { theme, constat, a_travailler: aTravailler } = saisie;
  const actuel = debriefs.find((d) => d.theme === theme);
  const evaluation = saisie.evaluation ?? actuel?.evaluation ?? null;
  const vide = !constat.trim() && !aTravailler.trim();
  return (
    <section className="proposition">
      <div className="tete-proposition">
        <select className="choix-theme" value={theme ?? ''} onChange={(e) => changer({ theme: e.target.value })} aria-label="Thème">
          {!theme && <option value="">Choisir un thème</option>}
          {THEMES.map((t) => <option key={t.cle} value={t.cle}>{t.nom}</option>)}
        </select>
        <button type="button" className="action" disabled={!constat.trim()} onClick={() => onCouper({ ...saisie, n: p.n })}>Couper en deux</button>
      </div>
      {p.theme == null
        ? <p className="a-verifier">Qwen n'a rangé cette note nulle part.</p>
        : p.notes.length > 0 && <p className="precision">Vos mots : {p.notes.join(' / ')}</p>}
      <ZoneTexte rows={2} maxLength={5000} valeur={constat} onChange={(t) => changer({ constat: t })} aria-label="Constat" />
      <ZoneTexte rows={1} maxLength={2000} valeur={aTravailler} onChange={(t) => changer({ a_travailler: t })} aria-label="À travailler" placeholder="À travailler" />
      <Segments nom="Évaluation" options={EVALUATIONS} valeur={evaluation == null ? null : evaluation - 1} onChoisir={(i) => changer({ evaluation: i + 1 })} />
      {evaluation == null && <p className="precision">Sans évaluation, ce match ne compte pas dans Progrès pour ce thème.</p>}
      <AVerifier nombres={p.aVerifier} />
      {(actuel?.constat || actuel?.a_travailler) && <p className="precision">S'ajoute à ce que vous avez déjà écrit.</p>}
      {etat.echec
        ? <EtatEnregistrement etat={etat} reessayer={reessayer} />
        : etat.texte && <p className="precision" role="status">Modifications gardées, pas encore ajoutées au débrief.</p>}
      <div className="boutons">
        <button type="button" className="action" onClick={onIgnorer}>Ignorer</button>
        <button type="button" className="action fort" disabled={!theme || vide} onClick={() => onGarder({ ...saisie, evaluation, n: p.n })}>Ajouter au débrief</button>
      </div>
    </section>
  );
}

// `onDebrief(debrief)` : thème complété, `onEnregistre()` : listes à relire.
export default function PropositionDebrief({ m, debriefs, onDebrief, onEnregistre }) {
  const { redacteur, redactions: [r], erreur, faire } = useRedactions(m.id, 'debrief');
  if (!redacteur) return null;

  const demander = () => faire(async () => {
    // la dernière phrase tapée n'est peut-être pas encore enregistrée
    await api.noterBilan(m.id, { bilan: m.bilan, ressenti: m.ressenti });
    await api.rediger(m.id, { type: 'debrief' });
  });

  const garder = (proposition) => faire(async () => {
    const { debrief } = await api.garderProposition(r.id, proposition);
    onDebrief(debrief);
    onEnregistre();
  });

  const { exemples } = redacteur;
  return (
    <div className="redaction">
      {(!r || r.etat === 'pret') && (
        <>
          <button type="button" className="action" disabled={!m.bilan.trim()} onClick={demander}>
            {r ? 'Demander un autre brouillon' : 'Ranger par thème avec Qwen'}
          </button>
          {exemples > 0 && <p className="apprentissage">Qwen s'inspire de {exemples > 1 ? `${exemples} exemples` : 'un exemple'} de vos débriefs.</p>}
        </>
      )}
      {r && (enCours(r) || r.etat === 'echec') && <Attente redaction={r} faire={faire} />}
      {erreur && <p className="erreur">{erreur}</p>}
      {r?.etat === 'pret' && (
        <>
          <h2>Brouillon de Qwen</h2>
          {r.resultat.map((p) => (
            <Proposition key={`${r.fini_le}-${p.n}-${p.version ?? 0}`} redactionId={r.id} propose={p} debriefs={debriefs}
              onGarder={garder} onCouper={(couper) => faire(() => api.relireRedaction(r.id, { couper }))}
              onIgnorer={() => faire(() => api.relireRedaction(r.id, { retirer: p.n }))} />
          ))}
        </>
      )}
    </div>
  );
}
