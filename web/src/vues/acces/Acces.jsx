// Porte d'entrée : l'écran de connexion tant que le serveur ne reconnaît personne, Tempo ensuite.
import { useCallback, useEffect, useState } from 'react';
import { api, DECONNECTE } from '../../api.js';
import App from '../../App.jsx';
import { Chargement } from '../Logo.jsx';
import Connexion from './Connexion.jsx';

export default function Acces() {
  const [compte, setCompte] = useState(null);
  const [erreur, setErreur] = useState(null);
  const relire = useCallback(() => api.compte()
    .then((c) => { setCompte(c); setErreur(null); })
    .catch((e) => setErreur(e.message)), []);

  useEffect(() => { relire(); }, [relire]);
  useEffect(() => {
    window.addEventListener(DECONNECTE, relire);
    return () => window.removeEventListener(DECONNECTE, relire);
  }, [relire]);

  async function quitter() {
    await api.deconnecter();
    window.location.hash = '/';
    relire();
  }

  if (compte?.connecte) return <App key={compte.demo} demo={compte.demo} onQuitter={quitter} />;
  if (compte) return <Connexion premierLancement={!compte.installe} onEntre={relire} />;
  if (!erreur) return <Chargement pleinePage />;
  return (
    <div className="porte">
      <p className="erreur">Serveur injoignable : {erreur}</p>
      <button type="button" className="action" onClick={relire}>Réessayer</button>
    </div>
  );
}
