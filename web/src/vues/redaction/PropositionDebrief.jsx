// Notes à chaud rangées par thème par Qwen. Chaque thème est relu, corrigé si besoin,
// puis ajouté au débrief ou ignoré : rien n'est gardé sans un geste.
import { useState } from 'react';
import { api } from '../../api.js';
import { enCours, useRedactions } from '../../redactions.js';
import { THEMES } from '../../regles.js';
import ZoneTexte from '../ZoneTexte.jsx';
import Attente from './Attente.jsx';
import AVerifier from './AVerifier.jsx';

const nomDuTheme = (cle) => THEMES.find((t) => t.cle === cle).nom;
const joindre = (avant, ajout) => [avant, ajout.trim()].filter(Boolean).join('\n');

function Theme({ propose, actuel, onAjouter, onIgnorer }) {
  const [constat, setConstat] = useState(propose.constat);
  const [aTravailler, setATravailler] = useState(propose.a_travailler);
  const nom = nomDuTheme(propose.theme);
  return (
    <section className="proposition">
      <h3>{nom}</h3>
      <ZoneTexte rows={2} maxLength={5000} valeur={constat} onChange={setConstat} aria-label={`Constat, ${nom}`} />
      <ZoneTexte rows={1} maxLength={2000} valeur={aTravailler} onChange={setATravailler} aria-label={`À travailler, ${nom}`} placeholder="À travailler" />
      <AVerifier nombres={propose.aVerifier} />
      {(actuel?.constat || actuel?.a_travailler) && <p className="precision">S'ajoute à ce que vous avez déjà écrit.</p>}
      <div className="boutons">
        <button type="button" className="action" onClick={onIgnorer}>Ignorer</button>
        <button type="button" className="action fort" onClick={() => onAjouter(constat, aTravailler)}>Ajouter au débrief</button>
      </div>
    </section>
  );
}

// `onDebrief(debrief)` : thème ajouté, `onEnregistre()` : listes à relire.
export default function PropositionDebrief({ m, debriefs, onDebrief, onEnregistre }) {
  const { branche, redactions: [r], erreur, faire } = useRedactions(m.id, 'debrief');
  if (!branche) return null;

  const demander = () => faire(async () => {
    // la dernière phrase tapée n'est peut-être pas encore enregistrée
    await api.noterBilan(m.id, { bilan: m.bilan, ressenti: m.ressenti });
    await api.rediger(m.id, { type: 'debrief' });
  });

  const retirer = (theme) => api.relireRedaction(r.id, { retirer: theme });

  const ajouter = (theme) => (constat, aTravailler) => faire(async () => {
    const actuel = debriefs.find((d) => d.theme === theme) ?? { evaluation: null, constat: '', a_travailler: '' };
    const debrief = {
      evaluation: actuel.evaluation,
      constat: joindre(actuel.constat, constat),
      a_travailler: joindre(actuel.a_travailler, aTravailler),
    };
    await api.noterDebrief(m.id, theme, debrief);
    onDebrief({ ...debrief, theme });
    onEnregistre();
    await retirer(theme);
  });

  return (
    <div className="redaction">
      {(!r || r.etat === 'pret') && (
        <button type="button" className="action" disabled={!m.bilan.trim()} onClick={demander}>
          {r ? 'Demander un autre brouillon' : 'Ranger par thème avec Qwen'}
        </button>
      )}
      {r && (enCours(r) || r.etat === 'echec') && <Attente redaction={r} faire={faire} />}
      {erreur && <p className="erreur">{erreur}</p>}
      {r?.etat === 'pret' && (
        <>
          <h2>Brouillon de Qwen</h2>
          {r.resultat.map((t) => (
            <Theme key={`${r.fini_le}-${t.theme}`} propose={t} actuel={debriefs.find((d) => d.theme === t.theme)}
              onAjouter={ajouter(t.theme)} onIgnorer={() => faire(() => retirer(t.theme))} />
          ))}
        </>
      )}
    </div>
  );
}
