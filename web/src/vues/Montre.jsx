// État de la montre : derniers échanges avec le serveur.
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { horodatageCourt } from '../regles.js';
import Entete from './Entete.jsx';
import Lignes from './Lignes.jsx';
import { Chargement } from './Logo.jsx';

export default function Montre({ grand }) {
  const [etat, setEtat] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    api.montre().then(setEtat).catch((e) => setErreur(e.message));
  }, []);

  return (
    <div className="montre">
      {grand ? <h1>Montre</h1> : <Entete titre="Montre" />}
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {!etat && !erreur && <Chargement />}
      {etat && (
        <Lignes lignes={[
          ['Dernière synchronisation', horodatageCourt(etat.derniereSynchro)],
          ['Matchs chargés', etat.matchsCharges.length],
          ['Dernière timeline reçue', horodatageCourt(etat.dernierCompteRendu)],
          ['Timelines reçues', etat.comptesRendus],
        ]} />
      )}
      <h2>Pour synchroniser</h2>
      <p className="prose">Sur l'iPhone, Tailscale actif et Garmin Connect ouvert. Sur la montre, Tempo puis Synchroniser.</p>
      <p className="prose">Après un match, la timeline part seule dès l'enregistrement si le téléphone est joignable.</p>
    </div>
  );
}
