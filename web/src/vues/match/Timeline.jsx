// Timeline d'un match : les minutes sur un trait vertical, l'équipe à domicile
// à gauche, l'équipe à l'extérieur à droite, les fins de période au milieu.
import { PALETTE_TEXTE } from '../../regles.js';

const CARTONS = { J: ['#F2C94C', 'Carton jaune'], R: ['#EB5757', 'Carton rouge'], B: ['#FFFFFF', 'Carton blanc'] };

function Evenement({ ligne, couleur }) {
  const [numero, precision] = ligne.detail.split(' · ');
  if (ligne.type === 'but') {
    return (
      <>
        <strong className="but" style={{ color: couleur }}>{precision}</strong>
        <span className="precision">But n° {numero}</span>
      </>
    );
  }
  if (ligne.type === 'remplacement') {
    const [sortant, entrant] = numero.split(' > ');
    return <span className="precision">sort {sortant}, entre {entrant}</span>;
  }
  const carton = CARTONS[ligne.couleur];
  return (
    <>
      {carton && <span className="carton" style={{ background: carton[0] }} role="img" aria-label={carton[1]} />}
      <span className="joueur"><strong>n° {numero}</strong><span className="precision">{precision}</span></span>
    </>
  );
}

// "1re mi-temps · arrêts 1:52" -> { titre: 'Mi-temps', details: ['arrêts 1:52'] }
function finDePeriode(ligne, derniere) {
  const [periode, ...details] = ligne.texte.split(' · ');
  if (derniere) return { titre: 'Fin du match', details };
  return { titre: periode === '1re mi-temps' ? 'Mi-temps' : `Fin, ${periode}`, details };
}

export default function Timeline({ lignes, m }) {
  if (lignes.length === 0) return <p className="vide">Aucun événement.</p>;
  const couleurs = [PALETTE_TEXTE[m.couleur_dom], PALETTE_TEXTE[m.couleur_ext]];
  let score = '0-0';
  return (
    <ol className="timeline">
      {lignes.map((l, i) => {
        if (l.type === 'but') score = l.detail.split(' · ')[1];
        if (l.type === 'fin') {
          const { titre, details } = finDePeriode(l, i === lignes.length - 1);
          return (
            <li key={i} className="periode">
              <strong>{titre}, {score.replace('-', ' - ')}</strong>
              <span className="precision">{[l.min, ...details].join(', ')}</span>
            </li>
          );
        }
        if (l.type === 'tab') {
          return <li key={i} className="periode"><strong>{l.texte.replace(' · ', ', ')}</strong></li>;
        }
        const evenement = <Evenement ligne={l} couleur={couleurs[l.eq]} />;
        return (
          <li key={i} className="evenement">
            <span className="cote-dom">{l.eq === 0 && evenement}</span>
            <span className="minute">{l.min}</span>
            <span className="cote-ext">{l.eq === 1 && evenement}</span>
          </li>
        );
      })}
    </ol>
  );
}
