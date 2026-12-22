// Haut de la page d'un match : les deux équipes, et entre elles le score ou l'heure.
import { PALETTE_TEXTE, dateLongue, heure, joursAvant } from '../../regles.js';

function Equipe({ nom, abreviation, couleur }) {
  return (
    <div className="affiche-equipe">
      <span className="abreviation" style={{ color: PALETTE_TEXTE[couleur] }}>{abreviation}</span>
      {nom && nom.toUpperCase() !== abreviation && <span className="nom">{nom}</span>}
    </div>
  );
}

function echeance(date) {
  const jours = joursAvant(date);
  if (jours === 0) return "aujourd'hui";
  return jours === 1 ? 'demain' : `dans ${jours} jours`;
}

export default function Affiche({ m, score }) {
  return (
    <div className="affiche">
      <div className="affiche-equipes">
        <Equipe nom={m.nom_dom} abreviation={m.equipe_dom} couleur={m.couleur_dom} />
        {score
          ? <div className="affiche-score">{score[0]} - {score[1]}</div>
          : <div className="affiche-score heure">{joursAvant(m.date) < 0 ? '-' : heure(m.date) ?? '-'}</div>}
        <Equipe nom={m.nom_ext} abreviation={m.equipe_ext} couleur={m.couleur_ext} />
      </div>
      <p>{dateLongue(m.date)}{joursAvant(m.date) >= 0 && !score ? `, ${echeance(m.date)}` : ''}</p>
      {m.epreuve && <p>{m.epreuve}</p>}
    </div>
  );
}
