// Grille JAD d'un match : les critères du rapport d'observation, rangés par niveau.
// Toucher un critère ouvre sa note et ce qui la justifie.
import { useId, useState } from 'react';
import { api } from '../../api.js';
import { useEnregistrement } from '../../enregistrement.js';
import { CRITERES, NIVEAUX } from '../../regles.js';
import EtatEnregistrement from '../EtatEnregistrement.jsx';
import Segments from '../Segments.jsx';
import ZoneTexte from '../ZoneTexte.jsx';
import ParNiveau from './ParNiveau.jsx';

const CHOIX = NIVEAUX.map((n) => n.court);

function Saisie({ matchId, critere, note, onChange, onEnregistre }) {
  const id = useId();
  const { noter, etat, reessayer } = useEnregistrement(async (valeur) => {
    await api.noterCritere(matchId, critere.cle, valeur);
    onEnregistre();
  });

  function changer(changement) {
    const suivante = { niveau: null, raison: '', ...note, ...changement, auteur: 'arbitre' };
    onChange(critere.cle, suivante.niveau == null ? null : { ...suivante, critere: critere.cle });
    noter(suivante);
  }

  return (
    <div className="saisie-note">
      <Segments nom={critere.nom} options={CHOIX} valeur={note ? note.niveau - 1 : null}
        onChoisir={(i) => changer({ niveau: note?.niveau === i + 1 ? null : i + 1 })} />
      {note && (
        <>
          <label htmlFor={id}>Pourquoi</label>
          <ZoneTexte id={id} rows={1} maxLength={500} valeur={note.raison} onChange={(raison) => changer({ raison })} />
        </>
      )}
      <EtatEnregistrement etat={etat} reessayer={reessayer} />
    </div>
  );
}

function AConfirmer({ matchId, nombre, onConfirme }) {
  const [erreur, setErreur] = useState(null);
  const confirmer = () => api.confirmerNotes(matchId).then(onConfirme).catch((e) => setErreur(e.message));
  return (
    <div className="a-confirmer">
      <p>{nombre > 1 ? `${nombre} notes proposées` : 'Une note proposée'} d'après vos débriefs. Touchez un critère pour le corriger.</p>
      <button type="button" className="action fort" onClick={confirmer}>Tout confirmer</button>
      {erreur && <p className="erreur">{erreur}</p>}
    </div>
  );
}

// `onNotes(changement)` : notes changées à l'écran, `onEnregistre()` : listes à relire.
export default function GrilleMatch({ matchId, notes, onNotes, onEnregistre }) {
  // { cle, niveau } du critère ouvert : il garde sa place tant qu'on le modifie
  const [ouvert, setOuvert] = useState(null);
  const [tout, setTout] = useState(false);
  const niveaux = Object.fromEntries(notes.map((n) => [n.critere, n.niveau]));
  const places = ouvert ? { ...niveaux, [ouvert.cle]: ouvert.niveau } : niveaux;
  const sansNote = CRITERES.filter((c) => !places[c.cle]).length;
  const montrerTout = tout || notes.length === 0;
  const proposees = notes.filter((n) => n.auteur === 'propose').length;
  const observee = notes.some((n) => n.auteur === 'observateur');
  const changer = (cle, note) => onNotes((avant) => [...avant.filter((n) => n.critere !== cle), ...(note ? [note] : [])]);

  function detail(c) {
    const note = notes.find((n) => n.critere === c.cle);
    if (note?.auteur === 'observateur') return <p className="historique">{note.raison}</p>;
    return <Saisie matchId={matchId} critere={c} note={note} onChange={changer} onEnregistre={onEnregistre} />;
  }

  return (
    <div className="grille">
      {proposees > 0 && (
        <AConfirmer matchId={matchId} nombre={proposees} onConfirme={(nouvelles) => { onNotes(() => nouvelles); onEnregistre(); }} />
      )}
      {observee && <p className="explication">Notes de votre observateur.</p>}
      <ParNiveau criteres={montrerTout ? CRITERES : CRITERES.filter((c) => places[c.cle])} niveaux={places}
        ouvert={ouvert?.cle} onOuvrir={(cle) => setOuvert(cle && { cle, niveau: niveaux[cle] })} detail={detail} />
      {!montrerTout && sansNote > 0 && (
        <button type="button" className="action" onClick={() => setTout(true)}>Noter les autres critères ({sansNote})</button>
      )}
    </div>
  );
}
