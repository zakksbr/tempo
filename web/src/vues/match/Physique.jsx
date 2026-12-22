// Physique de l'arbitre : calculé depuis le fichier Garmin s'il est là, sinon
// les quelques chiffres envoyés par la montre.
import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { directionDroite } from '../../terrain.js';
import Lignes from '../Lignes.jsx';
import { Chargement } from '../Logo.jsx';
import { Courses, Evenements, Heatmap } from '../physique/Cartes.jsx';
import FichierGps from '../physique/FichierGps.jsx';
import Intensite from '../physique/Intensite.jsx';
import Reglages from '../physique/Reglages.jsx';
import Tableau from '../physique/Tableau.jsx';
import Segments from '../Segments.jsx';

const PERIODES = ['Match', '1re', '2e', '1re prol.', '2e prol.'];

function ChiffresMontre({ d }) {
  return (
    <Lignes lignes={[
      ['Distance', d.distance != null ? `${(d.distance / 1000).toFixed(2).replace('.', ',')} km` : null],
      ['Cardio moyen', d.fcMoyenne],
      ['Cardio max', d.fcMax],
      ['Sprints à 18 km/h et plus', d.sprints],
      ['Vitesse max', d.vitesseMax ? `${String(d.vitesseMax).replace('.', ',')} km/h` : null],
      ['Distance en sprint', d.distanceSprints != null ? `${d.distanceSprints} m` : null],
    ]} />
  );
}

function Analyse({ m, analyse, onAnalyse }) {
  const [periode, setPeriode] = useState(0);
  const [apercu, setApercu] = useState(null);
  const [reglage, setReglage] = useState(false);
  const terrain = apercu ?? analyse.terrain;
  const cartes = { analyse, terrain, periode: periode === 0 ? null : periode - 1 };

  function fermer() {
    setApercu(null);
    setReglage(false);
  }

  const choix = analyse.parPeriode.length > 1 && (
    <Segments nom="Période affichée" options={PERIODES.slice(0, analyse.parPeriode.length + 1)} valeur={periode} onChoisir={setPeriode} />
  );

  return (
    <>
      <Tableau analyse={analyse} />
      <h2>Heatmap</h2>
      {choix}
      <Heatmap {...cartes} />
      <p className="legende">
        Le {directionDroite(terrain)} est à droite
        {!reglage && <button type="button" className="action" onClick={() => setReglage(true)}>Ajuster</button>}
      </p>
      {reglage && (
        <Reglages matchId={m.id} analyse={analyse} onApercu={setApercu} onFermer={fermer}
          onAnalyse={(a) => { onAnalyse(a); setPeriode(0); fermer(); }} />
      )}
      <h2>Courses rapides</h2>
      <Courses {...cartes} />
      <p className="legende vitesses"><span>15 km/h</span><span>18 km/h</span><span>21 km/h</span></p>
      <h2>Intensité</h2>
      <p className="legende">Mètres au-dessus de 15 km/h, par 5 minutes</p>
      <Intensite tranches={analyse.tranches} minutesParPeriode={m.duree} />
      {analyse.evenements.length > 0 && (
        <>
          <h2>Buts et cartons</h2>
          <Evenements analyse={analyse} terrain={terrain} m={m} />
          <p className="legende">Où j'étais au moment de la saisie sur la montre</p>
        </>
      )}
      <div className="fichier-gps"><FichierGps matchId={m.id} libelle="Remplacer le fichier Garmin" onAnalyse={onAnalyse} /></div>
    </>
  );
}

export default function Physique({ m, donnees }) {
  const [analyse, setAnalyse] = useState(undefined);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    api.physique(m.id).then(setAnalyse).catch((e) => setErreur(e.message));
  }, [m.id]);

  if (erreur) return <p className="erreur">{erreur}</p>;
  if (analyse === undefined) return <Chargement />;
  if (analyse) return <div className="physique"><Analyse key={analyse.fichier} m={m} analyse={analyse} onAnalyse={setAnalyse} /></div>;
  return (
    <div className="physique">
      {donnees && <ChiffresMontre d={donnees} />}
      <div className="fichier-gps">
        <p>Pour la heatmap et les courses : l'activité sur connect.garmin.com, puis « Exporter en TCX ».</p>
        <FichierGps matchId={m.id} libelle="Ajouter le fichier Garmin" onAnalyse={setAnalyse} />
      </div>
    </div>
  );
}
