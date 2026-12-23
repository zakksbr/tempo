// Page d'un match. Terminé : résumé, timeline, physique, débrief et grille en onglets
// (sur ordinateur, le physique reste affiché à droite). À venir : sa fiche.
import { useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';
import { joursAvant } from '../../regles.js';
import { useRetour } from '../../retour.js';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import GrilleMatch from '../grille/GrilleMatch.jsx';
import Affiche from './Affiche.jsx';
import Debrief from './Debrief.jsx';
import Physique from './Physique.jsx';
import Resume from './Resume.jsx';
import Timeline from './Timeline.jsx';

const SAISIE_EN_COURS_MS = 3000;

const estPasse = (m, cr) => cr != null || joursAvant(m.date) < 0;

function ongletsDe(m, cr, grand) {
  if (!estPasse(m, cr)) return [];
  return ['Résumé', cr && 'Timeline', !grand && 'Physique', 'Débrief', 'Grille'].filter(Boolean);
}

function Onglets({ noms, actif, onChoisir }) {
  return (
    <div className="onglets" role="tablist">
      {noms.map((nom) => (
        <button key={nom} type="button" role="tab" aria-selected={nom === actif} onClick={() => onChoisir(nom)}>{nom}</button>
      ))}
    </div>
  );
}

// `debriefDabord` : onglet à ouvrir quand on vient des débriefs. `onModifie` : score ou débrief changé, listes à relire.
export default function VueMatch({ id, grand, debriefDabord, onSupprimer, onModifie }) {
  const [detail, setDetail] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [choix, setChoix] = useState(debriefDabord ?? 'Timeline');

  useEffect(() => {
    api.match(id).then(setDetail).catch((e) => setErreur(e.message));
  }, [id]);

  // De retour sur la page, le match est relu, sauf si une saisie est en cours : elle serait perdue.
  const derniereSaisie = useRef(0);
  const saisir = () => { derniereSaisie.current = Date.now(); };
  useRetour(async () => {
    const depart = Date.now();
    if (depart - derniereSaisie.current < SAISIE_EN_COURS_MS) return;
    const relu = await api.match(id).catch(() => null);
    if (relu && derniereSaisie.current < depart) setDetail(relu);
  });

  const modifier = <a className="action" href={`#/match/${id}/modifier`}>Modifier</a>;
  const entete = !grand && (
    <Entete gauche={<a className="action" href={debriefDabord ? '#/debriefs' : '#/'}>{debriefDabord ? 'Débriefs' : 'Matchs'}</a>} titre="Match" droite={detail && modifier} />
  );
  if (erreur) return <>{entete}<p className="erreur">{erreur}</p></>;
  if (!detail) return <>{entete}<Chargement /></>;

  const { match: m, compteRendu: cr, debriefs, notes, score } = detail;
  const avecPhysique = grand && estPasse(m, cr);
  const onglets = ongletsDe(m, cr, grand);
  const onglet = onglets.includes(choix) ? choix : 'Résumé';
  const noterDetail = (nouveau) => { setDetail(nouveau); onModifie(); };
  const changer = (changement) => { saisir(); setDetail((d) => ({ ...d, ...changement(d) })); };
  const noterBilan = (bilan) => changer((d) => ({ match: { ...d.match, ...bilan } }));
  const noterDebrief = (debrief) => changer((d) => ({ debriefs: [...d.debriefs.filter((x) => x.theme !== debrief.theme), debrief] }));

  const changerNotes = (changement) => changer((d) => ({ notes: changement(d.notes) }));
  // proposition de Claude ajoutée : seul ce qui a changé est repris, une saisie en cours reste
  const reprendre = ({ debrief, note }) => {
    if (debrief) noterDebrief(debrief);
    if (note) changerNotes((avant) => [...avant.filter((n) => n.critere !== note.critere), note]);
    onModifie();
  };

  return (
    <div className="vue-match">
      {entete}
      <Affiche m={m} score={score} />
      {grand && <div className="modifier">{modifier}</div>}
      <div className={avecPhysique ? 'deux-colonnes' : 'une-colonne'}>
        <div>
          {onglets.length > 0 && <Onglets noms={onglets} actif={onglet} onChoisir={setChoix} />}
          {onglet === 'Résumé' && <Resume m={m} donnees={cr?.donnees} timeline={cr?.timeline} onSupprimer={onSupprimer} />}
          {onglet === 'Timeline' && <Timeline m={m} score={score} compteRendu={cr} onModifie={noterDetail} />}
          {onglet === 'Physique' && <Physique m={m} donnees={cr?.donnees} />}
          {onglet === 'Débrief' && (
            <Debrief m={m} debriefs={debriefs} onBilan={noterBilan} onDebrief={noterDebrief} onAjoute={reprendre} onEnregistre={onModifie} />
          )}
          {onglet === 'Grille' && <GrilleMatch matchId={m.id} notes={notes} onNotes={changerNotes} onEnregistre={onModifie} />}
        </div>
        {avecPhysique && <aside><h2>Physique</h2><Physique m={m} donnees={cr?.donnees} /></aside>}
      </div>
    </div>
  );
}
