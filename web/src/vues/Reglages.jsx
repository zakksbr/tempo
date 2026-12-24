// Réglages : état de la montre (derniers échanges avec le serveur) et déconnexion.
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { horodatageCourt } from '../regles.js';
import Entete from './Entete.jsx';
import Lignes from './Lignes.jsx';
import { Chargement } from './Logo.jsx';

export default function Reglages({ grand, demo, onQuitter }) {
  const [etat, setEtat] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    api.montre().then(setEtat).catch((e) => setErreur(e.message));
  }, []);

  return (
    <div className="reglages-page">
      {grand ? <h1>Réglages</h1> : <Entete gauche={<a className="action" href="#/">Accueil</a>} titre="Réglages" />}
      <h2>Montre</h2>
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
      <h3>Pour synchroniser</h3>
      <p className="prose">Sur l'iPhone, Tailscale actif et Garmin Connect ouvert. Sur la montre, Tempo puis Synchroniser.</p>
      <p className="prose">Après un match, la timeline part seule dès l'enregistrement si le téléphone est joignable.</p>
      <h2>Accès</h2>
      <p className="prose"><button type="button" className="action danger" onClick={onQuitter}>{demo ? 'Quitter la démo' : 'Se déconnecter'}</button></p>
    </div>
  );
}
