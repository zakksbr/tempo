// Notes à chaud rangées par thème par Qwen. Chaque proposition est relue, corrigée ou changée
// de thème si besoin, puis ajoutée au débrief ou ignorée : rien n'est gardé sans un geste.
// Ce qui est gardé sert d'exemple à Qwen pour les matchs suivants.
import { useState } from 'react';
import { api } from '../../api.js';
import { enCours, useRedactions } from '../../redactions.js';
import { THEMES } from '../../regles.js';
import ZoneTexte from '../ZoneTexte.jsx';
import Attente from './Attente.jsx';
import AVerifier from './AVerifier.jsx';

function Proposition({ propose: p, debriefs, onGarder, onIgnorer }) {
  const [theme, setTheme] = useState(p.theme ?? '');
  const [constat, setConstat] = useState(p.constat);
  const [aTravailler, setATravailler] = useState(p.a_travailler);
  const actuel = debriefs.find((d) => d.theme === theme);
  const vide = !constat.trim() && !aTravailler.trim();
  return (
    <section className="proposition">
      <select className="choix-theme" value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Thème">
        {!theme && <option value="">Choisir un thème</option>}
        {THEMES.map((t) => <option key={t.cle} value={t.cle}>{t.nom}</option>)}
      </select>
      {p.theme == null
        ? <p className="a-verifier">Qwen n'a rangé cette note nulle part.</p>
        : p.notes.length > 0 && <p className="precision">Vos mots : {p.notes.join(' / ')}</p>}
      <ZoneTexte rows={2} maxLength={5000} valeur={constat} onChange={setConstat} aria-label="Constat" />
      <ZoneTexte rows={1} maxLength={2000} valeur={aTravailler} onChange={setATravailler} aria-label="À travailler" placeholder="À travailler" />
      <AVerifier nombres={p.aVerifier} />
      {(actuel?.constat || actuel?.a_travailler) && <p className="precision">S'ajoute à ce que vous avez déjà écrit.</p>}
      <div className="boutons">
        <button type="button" className="action" onClick={onIgnorer}>Ignorer</button>
        <button type="button" className="action fort" disabled={!theme || vide}
          onClick={() => onGarder({ n: p.n, theme, constat, a_travailler: aTravailler })}>Ajouter au débrief</button>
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
            <Proposition key={`${r.fini_le}-${p.n}`} propose={p} debriefs={debriefs}
              onGarder={garder} onIgnorer={() => faire(() => api.relireRedaction(r.id, { retirer: p.n }))} />
          ))}
        </>
      )}
    </div>
  );
}
