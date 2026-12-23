// Où en est l'arbitre sur chaque critère, d'après ses derniers matchs notés (calculé par le
// serveur). Toucher un critère montre ses dernières notes et leurs raisons.
import { useState } from 'react';
import { NIVEAUX, jourCourt, nomDom, nomExt } from '../../regles.js';
import ParNiveau from './ParNiveau.jsx';

const NOTES_AFFICHEES = 3;

function Historique({ matchs, notes }) {
  const [tout, setTout] = useState(false);
  const lignes = matchs.map((m) => ({ m, n: notes.find((n) => n.match_id === m.id) })).filter(({ n }) => n).reverse();
  if (lignes.length === 0) return <p className="historique">Se note dans le débrief d'un match.</p>;
  return (
    <div className="historique">
      {lignes.slice(0, tout ? undefined : NOTES_AFFICHEES).map(({ m, n }) => (
        <a key={m.id} href={`#/match/${m.id}/debrief`}>
          <strong className={NIVEAUX[n.niveau - 1].code}>{NIVEAUX[n.niveau - 1].nom}</strong>
          {n.raison && <span>{n.raison}</span>}
          <span className="precision">{jourCourt(m.date)}, {nomDom(m)} - {nomExt(m)}{n.auteur === 'observateur' && ', noté par votre observateur'}</span>
        </a>
      ))}
      {!tout && lignes.length > NOTES_AFFICHEES && (
        <button type="button" className="action" onClick={() => setTout(true)}>Voir les {lignes.length} matchs</button>
      )}
    </div>
  );
}

// `versTheme` : lien vers les conseils et exercices du critère ouvert.
export default function GrilleSaison({ criteres, matchs, suivi, versTheme }) {
  const [ouvert, setOuvert] = useState(null);
  return (
    <div className="grille">
      <ParNiveau criteres={criteres} niveaux={suivi.niveaux} ouvert={ouvert} onOuvrir={setOuvert}
        detail={(c) => (
          <>
            <Historique matchs={matchs} notes={suivi.notes.filter((n) => n.critere === c.cle)} />
            {versTheme && <a className="action" href={`#/themes/${c.theme}`}>Conseils et exercices</a>}
          </>
        )} />
    </div>
  );
}
