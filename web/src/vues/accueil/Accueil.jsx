// Accueil : la fiche d'arbitre du jour, puis ce qui arrive, match et échéances dans l'ordre.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api.js';
import { dateLongue } from '../../regles.js';
import { useRetour } from '../../retour.js';
import Texte from '../fiches/Texte.jsx';
import { Chargement, Logo } from '../Logo.jsx';
import AVenir from './AVenir.jsx';

const aujourdhui = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return dateLongue(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T00:00`);
};

function Fiche({ fiche, onAutre }) {
  return (
    <section className="fiche-du-jour" aria-label="Fiche d'arbitre">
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
  // au retour sur la page, la fiche choisie reste affichée
  const relire = useCallback(() => api.accueil()
    .then((a) => { setAccueil((avant) => ({ ...a, fiche: avant?.fiche ?? a.fiche })); setErreur(null); })
    .catch((e) => setErreur(e.message)), []);
  useEffect(() => { relire(); }, [relire]);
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
