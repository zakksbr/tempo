// Timeline d'un match : les minutes sur un trait vertical, l'équipe à domicile
// à gauche, l'équipe à l'extérieur à droite, les fins de période au milieu.
import { PALETTE_TEXTE } from '../../regles.js';

const CARTONS = { J: ['#F2C94C', 'Carton jaune'], R: ['#EB5757', 'Carton rouge'], B: ['#FFFFFF', 'Carton blanc'] };

const numero = (n) => (n == null ? '' : ` n° ${n}`);

function Evenement({ ligne: l, couleur }) {
  if (l.type === 'but') {
    return (
      <>
        {l.score && <strong className="but" style={{ color: couleur }}>{l.score}</strong>}
        <span className={l.score ? 'precision' : 'but-sans-score'} style={l.score ? undefined : { color: couleur }}>But{numero(l.num)}</span>
      </>
    );
  }
  if (l.type === 'remplacement') {
    const mouvements = [l.num != null && `sort ${l.num}`, l.entrant != null && `entre ${l.entrant}`].filter(Boolean);
    return <span className="precision">{mouvements.join(', ')}</span>;
  }
  const carton = CARTONS[l.couleur];
  return (
    <>
      {carton && <span className="carton" style={{ background: carton[0] }} role="img" aria-label={carton[1]} />}
      <span className="joueur"><strong>{l.num == null ? 'n° inconnu' : `n° ${l.num}`}</strong><span className="precision">{l.precision}</span></span>
    </>
  );
}

function titrePeriode(ligne, derniere) {
  if (derniere) return 'Fin du match';
  return ligne.nom === '1re mi-temps' ? 'Mi-temps' : `Fin, ${ligne.nom}`;
}

export default function Timeline({ lignes, m }) {
  if (lignes.length === 0) return <p className="vide">Aucun événement.</p>;
  const couleurs = [PALETTE_TEXTE[m.couleur_dom], PALETTE_TEXTE[m.couleur_ext]];
  return (
    <ol className="timeline">
      {lignes.map((l, i) => {
        if (l.type === 'fin') {
          const details = [l.min, l.precision].filter(Boolean).join(', ');
          return (
            <li key={i} className="periode">
              <strong>{[titrePeriode(l, i === lignes.length - 1), l.score?.replace('-', ' - ')].filter(Boolean).join(', ')}</strong>
              {details && <span className="precision">{details}</span>}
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
