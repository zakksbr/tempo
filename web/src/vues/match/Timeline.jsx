// Timeline d'un match : les minutes sur un trait vertical, l'équipe à domicile
// à gauche, l'équipe à l'extérieur à droite, les fins de période au milieu.
// Toucher un événement ouvre sa correction à la même place.
import { useState } from 'react';
import { api } from '../../api.js';
import { PALETTE_TEXTE, nomDom, nomExt } from '../../regles.js';
import SaisieEvenement from './SaisieEvenement.jsx';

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

function Periode({ ligne: l, derniere }) {
  const details = [l.min, l.precision].filter(Boolean).join(', ');
  return (
    <li className="periode">
      <strong>{[titrePeriode(l, derniere), l.score?.replace('-', ' - ')].filter(Boolean).join(', ')}</strong>
      {details && <span className="precision">{details}</span>}
    </li>
  );
}

// Score saisi à la main différent des buts de la timeline : ce qu'il manque, ou ce qui est en trop.
function ecartDeButs(lignes, m, score) {
  const buts = [0, 1].map((eq) => lignes.filter((l) => l.type === 'but' && l.eq === eq).length);
  const phrases = [nomDom(m), nomExt(m)].map((nom, eq) => {
    const ecart = score[eq] - buts[eq];
    if (ecart === 0) return null;
    const nombre = `${Math.abs(ecart)} but${Math.abs(ecart) > 1 ? 's' : ''}`;
    return ecart > 0 ? `il manque ${nombre} de ${nom}` : `${nombre} de trop pour ${nom}`;
  }).filter(Boolean);
  return phrases.length > 0 ? `Score final ${score.join(' - ')} : ${phrases.join(', ')} dans la timeline.` : null;
}

const NOUVEAU = 'nouveau';

export default function Timeline({ m, score, compteRendu, onModifie }) {
  const { timeline: lignes, corrige } = compteRendu;
  const [ouvert, setOuvert] = useState(null); // identifiant de l'événement en correction, ou NOUVEAU
  const [erreur, setErreur] = useState(null);
  const couleurs = [PALETTE_TEXTE[m.couleur_dom], PALETTE_TEXTE[m.couleur_ext]];

  async function appliquer(appel) {
    onModifie(await appel);
    setOuvert(null);
  }

  function retablir() {
    if (!window.confirm('Annuler toutes vos corrections et revenir à la timeline d\'origine ?')) return;
    appliquer(api.retablirTimeline(m.id)).catch((e) => setErreur(e.message));
  }

  const saisie = (ligne) => (
    <SaisieEvenement
      ligne={ligne}
      equipes={[m.equipe_dom, m.equipe_ext]}
      onEnregistrer={(e) => appliquer(ligne ? api.corrigerEvenement(m.id, ligne.id, e) : api.ajouterEvenement(m.id, e))}
      onSupprimer={() => appliquer(api.supprimerEvenement(m.id, ligne.id))}
      onFermer={() => setOuvert(null)}
    />
  );

  function ligne(l, i) {
    if (l.type === 'fin') return <Periode key={i} ligne={l} derniere={i === lignes.length - 1} />;
    if (l.type === 'tab') return <li key={i} className="periode"><strong>{l.texte.replace(' · ', ', ')}</strong></li>;
    if (l.id === ouvert) return <li key={i} className="en-correction">{saisie(l)}</li>;
    const evenement = <Evenement ligne={l} couleur={couleurs[l.eq]} />;
    return (
      <li key={i}>
        <button type="button" className="evenement" onClick={() => setOuvert(l.id)}>
          <span className="cote-dom">{l.eq === 0 && evenement}</span>
          <span className="minute">{l.min}</span>
          <span className="cote-ext">{l.eq === 1 && evenement}</span>
        </button>
      </li>
    );
  }

  const ecart = score && ecartDeButs(lignes, m, score);
  return (
    <>
      {ecart && <p className="ecart">{ecart}</p>}
      {lignes.length === 0 ? <p className="vide">Aucun événement.</p> : <ol className="timeline">{lignes.map(ligne)}</ol>}
      {ouvert === NOUVEAU ? saisie(null) : (
        <div className="bas-de-timeline">
          <button type="button" className="action fort" onClick={() => setOuvert(NOUVEAU)}>Ajouter un événement</button>
          {corrige && <button type="button" className="action" onClick={retablir}>Annuler mes corrections</button>}
          <p>Touchez un événement pour le corriger.</p>
        </div>
      )}
      {erreur && <p className="erreur">{erreur}</p>}
    </>
  );
}
