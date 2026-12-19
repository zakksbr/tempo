// État de la montre (maquette 11.4) : derniers échanges avec le serveur.
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { horodatageCourt } from '../regles.js';

export default function Montre({ grand }) {
  const [etat, setEtat] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    api.montre().then(setEtat).catch((e) => setErreur(e.message));
  }, []);

  return (
    <div className="montre">
      {!grand && <div className="nav"><span /><span /></div>}
      <h1 className="titre">Montre</h1>
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {etat && (
        <>
          <div className="champ"><span>Dernière synchronisation</span><span className="valeur">{horodatageCourt(etat.derniereSynchro)}</span></div>
          <div className="champ"><span>Matchs chargés</span><span className="valeur">{etat.matchsCharges.length}</span></div>
          <div className="champ"><span>Dernière timeline reçue</span><span className="valeur">{horodatageCourt(etat.dernierCompteRendu)}</span></div>
          <div className="champ"><span>Timelines reçues</span><span className="valeur">{etat.comptesRendus}</span></div>
        </>
      )}
      <h2 className="section">Pour synchroniser</h2>
      <p className="texte">
        Tailscale actif sur l'iPhone, appli Garmin Connect ouverte, puis sur la montre : Tempo, Synchroniser.
        La montre envoie d'abord ses timelines, puis reçoit les matchs à venir. Après un match, la timeline part
        seule dès l'enregistrement si le téléphone est joignable.
      </p>
    </div>
  );
}
