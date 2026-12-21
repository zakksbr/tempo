// Page d'un match. Terminé : résumé, timeline, physique et notes en onglets
// (sur ordinateur, le physique reste affiché à droite). À venir : sa fiche.
import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { joursAvant } from '../../regles.js';
import Entete from '../Entete.jsx';
import { Chargement } from '../Logo.jsx';
import Affiche from './Affiche.jsx';
import Notes from './Notes.jsx';
import Physique from './Physique.jsx';
import Resume from './Resume.jsx';
import Timeline from './Timeline.jsx';

function ongletsDe(m, cr, grand) {
  if (cr) return grand ? ['Résumé', 'Timeline', 'Notes'] : ['Résumé', 'Timeline', 'Physique', 'Notes'];
  return joursAvant(m.date) < 0 ? ['Résumé', 'Notes'] : [];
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

export default function VueMatch({ id, grand, onSupprimer }) {
  const [detail, setDetail] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [choix, setChoix] = useState('Timeline');

  useEffect(() => {
    api.match(id).then(setDetail).catch((e) => setErreur(e.message));
  }, [id]);

  const modifier = <a className="action" href={`#/match/${id}/modifier`}>Modifier</a>;
  const entete = !grand && (
    <Entete gauche={<a className="action" href="#/">Matchs</a>} titre="Match" droite={detail && modifier} />
  );
  if (erreur) return <>{entete}<p className="erreur">{erreur}</p></>;
  if (!detail) return <>{entete}<Chargement /></>;

  const { match: m, compteRendu: cr } = detail;
  const onglets = ongletsDe(m, cr, grand);
  const onglet = onglets.includes(choix) ? choix : 'Résumé';
  const noter = (bilan) => setDetail((d) => ({ ...d, match: { ...d.match, ...bilan } }));

  return (
    <div className="vue-match">
      {entete}
      <Affiche m={m} score={cr?.score} />
      {grand && <div className="modifier">{modifier}</div>}
      <div className={grand && cr ? 'deux-colonnes' : 'une-colonne'}>
        <div>
          {onglets.length > 0 && <Onglets noms={onglets} actif={onglet} onChoisir={setChoix} />}
          {onglet === 'Résumé' && <Resume m={m} donnees={cr?.donnees} onSupprimer={onSupprimer} />}
          {onglet === 'Timeline' && <Timeline lignes={cr.timeline} m={m} />}
          {onglet === 'Physique' && <Physique donnees={cr.donnees} />}
          {onglet === 'Notes' && <Notes m={m} onChange={noter} />}
        </div>
        {grand && cr && <aside><h2>Physique</h2><Physique donnees={cr.donnees} /></aside>}
      </div>
    </div>
  );
}
