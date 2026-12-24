// Accueil : une fiche d'arbitre, puis ce qui arrive, match et échéances dans l'ordre.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';
import { dateLongue } from '../../regles.js';
import { useRetour } from '../../retour.js';
import Texte from '../fiches/Texte.jsx';
import { Chargement, Logo } from '../Logo.jsx';
import AVenir from './AVenir.jsx';

// Le serveur passe à la fiche suivante toutes les dix minutes, à l'heure ronde.
const FICHE_MS = 10 * 60 * 1000;
const MARGE_MS = 1000; // l'horloge du serveur peut retarder un peu
const creneau = () => Math.floor((Date.now() - MARGE_MS) / FICHE_MS);

const aujourdhui = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return dateLongue(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T00:00`);
};

function Fiche({ fiche, onAutre }) {
  return (
    <section className="carte-arbitre" aria-label="Fiche d'arbitre">
      <div aria-live="polite">
        <h2>{fiche.titre}</h2>
        <Texte texte={fiche.texte} />
      </div>
      <p className="rang">
        <span>Fiche {fiche.numero} sur {fiche.total}</span>
        {fiche.total > 1 && <button type="button" className="action" onClick={onAutre}>Une autre</button>}
      </p>
    </section>
  );
}

export default function Accueil({ grand }) {
  const [accueil, setAccueil] = useState(null);
  const [erreur, setErreur] = useState(null);
  const affichee = useRef(null); // créneau de la fiche à l'écran
  // une fiche choisie avec « Une autre » reste jusqu'au changement suivant
  const relire = useCallback(() => api.accueil()
    .then((a) => {
      const nouvelle = affichee.current !== creneau();
      affichee.current = creneau();
      setAccueil((avant) => ({ ...a, fiche: nouvelle ? a.fiche : avant?.fiche ?? a.fiche }));
      setErreur(null);
    })
    .catch((e) => setErreur(e.message)), []);
  useEffect(() => {
    let minuterie;
    const attendre = () => {
      minuterie = setTimeout(() => { relire(); attendre(); }, FICHE_MS - ((Date.now() - MARGE_MS) % FICHE_MS));
    };
    relire();
    attendre();
    return () => clearTimeout(minuterie);
  }, [relire]);
  useRetour(relire);

  const autreFiche = () => api.accueil(accueil.fiche.numero + 1)
    .then(({ fiche }) => setAccueil((avant) => ({ ...avant, fiche })))
    .catch((e) => setErreur(e.message));

  return (
    <div className="accueil">
      <header className="bonjour">
        <Logo taille={grand ? 84 : 60} />
        <div>
          <h1>Bonjour{accueil?.nom && ` ${accueil.nom}`}{'\u00a0'}!</h1>
          <p>{aujourdhui()}</p>
        </div>
        {!grand && <a className="action" href="#/reglages">Réglages</a>}
      </header>
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {!accueil && !erreur && <Chargement />}
      {accueil && (
        <div className="accueil-corps">
          {accueil.fiche && <Fiche fiche={accueil.fiche} onAutre={autreFiche} />}
          <AVenir match={accueil.match} echeances={accueil.echeances} onChange={(echeances) => setAccueil((avant) => ({ ...avant, echeances }))} />
        </div>
      )}
    </div>
  );
}
