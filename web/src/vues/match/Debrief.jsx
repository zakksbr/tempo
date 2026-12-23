// Débrief d'un match : ressenti, notes libres (que Qwen peut ranger), puis un constat par thème.
import { api } from '../../api.js';
import { useEnregistrement } from '../../enregistrement.js';
import { RESSENTIS, THEMES } from '../../regles.js';
import EtatEnregistrement from '../EtatEnregistrement.jsx';
import Segments from '../Segments.jsx';
import Discussion from '../claude/Discussion.jsx';
import PropositionDebrief from '../redaction/PropositionDebrief.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import ThemeDebrief from './ThemeDebrief.jsx';

export default function Debrief({ m, debriefs, onBilan, onDebrief, onAjoute, onEnregistre }) {
  const { noter, etat, reessayer } = useEnregistrement((bilan) => api.noterBilan(m.id, bilan));

  function changer(changement) {
    const bilan = { bilan: m.bilan, ressenti: m.ressenti, ...changement };
    onBilan(bilan);
    noter(bilan);
  }

  return (
    <div className="debrief">
      <Discussion sujet={`match-${m.id}`} question="Analyse ce match : ce qui a marché, ce qui a coincé, et ce que je travaille au prochain." onAjoute={onAjoute} />
      <h2>Ressenti</h2>
      <Segments nom="Ressenti" options={RESSENTIS} valeur={m.ressenti == null ? null : m.ressenti - 1}
        onChoisir={(i) => changer({ ressenti: m.ressenti === i + 1 ? null : i + 1 })} />
      <h2><label htmlFor="bilan">Notes à chaud</label></h2>
      <ZoneTexte id="bilan" rows={4} maxLength={5000} valeur={m.bilan} onChange={(bilan) => changer({ bilan })}
        placeholder="Ce qui a marché, ce qui est à revoir. Des numéros, aucun nom de joueur." />
      <EtatEnregistrement etat={etat} reessayer={reessayer} />
      <PropositionDebrief m={m} debriefs={debriefs} onDebrief={onDebrief} onEnregistre={onEnregistre} />
      <h2>Par thème</h2>
      {THEMES.map((t) => (
        <ThemeDebrief key={t.cle} matchId={m.id} theme={t} debrief={debriefs.find((d) => d.theme === t.cle)}
          onChange={onDebrief} onEnregistre={onEnregistre} />
      ))}
    </div>
  );
}
