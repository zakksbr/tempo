// Débrief d'un match : les notes à chaud, ce que Claude ou Qwen en tire, la grille JAD remplie d'après
// elles, et un seul bouton pour valider. Une fois validé, Qwen le retient ; on peut y revenir.
import { api } from '../../api.js';
import { useEnregistrement } from '../../enregistrement.js';
import { RESSENTIS, THEMES } from '../../regles.js';
import { useReponses } from '../../reponses.js';
import EtatEnregistrement from '../EtatEnregistrement.jsx';
import Paragraphes from '../Paragraphes.jsx';
import Segments from '../Segments.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import AGarder, { resteAGarder } from '../claude/AGarder.jsx';
import Discussion from '../claude/Discussion.jsx';
import GrilleMatch from '../grille/GrilleMatch.jsx';

function AnciensConstats({ debriefs }) {
  const ecrits = THEMES.map((t) => ({ ...t, ...debriefs.find((d) => d.theme === t.cle) })).filter((t) => t.constat || t.a_travailler);
  if (ecrits.length === 0) return null;
  return (
    <details className="anciens">
      <summary>Vos anciens constats</summary>
      {ecrits.map((t) => (
        <section key={t.cle}>
          <h3>{t.nom}</h3>
          <Paragraphes texte={t.constat} />
          {t.a_travailler && <p className="a-travailler">À travailler : {t.a_travailler}</p>}
        </section>
      ))}
    </details>
  );
}

// `onNotes(changement)` : grille changée à l'écran, `relireNotes()` : à relire sur le serveur,
// `onEnregistre()` : listes à relire.
export default function Debrief({ m, debriefs, notes, onBilan, onNotes, relireNotes, onEnregistre }) {
  const { noter, etat, reessayer } = useEnregistrement((bilan) => api.noterBilan(m.id, bilan));
  const sujet = `match-${m.id}`;
  const discussion = useReponses(api.discussion, sujet, relireNotes);
  const { liste, attendue, erreur, faire } = discussion;

  function changer(changement) {
    const bilan = { bilan: m.bilan, ressenti: m.ressenti, ...changement };
    onBilan(bilan);
    noter(bilan);
  }

  const valider = async () => {
    const fait = await faire(async () => {
      const { notes: validees } = await api.validerDebrief(m.id);
      onNotes(() => validees);
    });
    if (fait) onEnregistre();
  };

  const aValider = !attendue && (notes.some((n) => n.auteur === 'propose') || resteAGarder(liste) || liste.some((e) => e.debrief && !e.valide));
  const valide = !attendue && !aValider && notes.length > 0;
  return (
    <div className="debrief">
      <h2><label htmlFor="bilan">Vos notes à chaud</label></h2>
      <ZoneTexte id="bilan" rows={3} maxLength={5000} valeur={m.bilan} onChange={(bilan) => changer({ bilan })}
        placeholder="Ce qui a marché, ce qui a coincé, en vrac. Des numéros, aucun nom de joueur." />
      <Segments nom="Ressenti" options={RESSENTIS} valeur={m.ressenti == null ? null : m.ressenti - 1}
        onChoisir={(i) => changer({ ressenti: m.ressenti === i + 1 ? null : i + 1 })} />
      <EtatEnregistrement etat={etat} reessayer={reessayer} />

      <Discussion discussion={discussion} sujet={sujet} titre="Le débrief" principal={!aValider}
        premiere={{ question: 'Débriefe ce match.', invite: 'Débriefer avec' }}
        refaire={{ question: 'Refais ce débrief.', invite: 'Refaire avec' }}
        avant={() => api.noterBilan(m.id, { bilan: m.bilan, ressenti: m.ressenti })}>
        <AGarder discussion={discussion} action={{ nom: 'Retirer', garder: false }} />
      </Discussion>

      <GrilleMatch matchId={m.id} notes={notes} onNotes={onNotes} onEnregistre={onEnregistre} />
      {aValider && (
        <div className="validation">
          <button type="button" className="bouton" onClick={valider}>Valider le débrief</button>
          {erreur && <p className="erreur">{erreur}</p>}
        </div>
      )}
      {valide && <p className="precision valide" role="status">Débrief validé.{(m.bilan || debriefs.length > 0) && ' Qwen le retient.'}</p>}
      <AnciensConstats debriefs={debriefs} />
    </div>
  );
}
