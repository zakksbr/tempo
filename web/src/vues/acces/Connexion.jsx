// Connexion de l'arbitre, ou création de son accès au premier lancement. La démonstration
// s'ouvre sans compte.
import { useState } from 'react';
import { api } from '../../api.js';
import { Logo } from '../Logo.jsx';

const MOT_DE_PASSE_MIN = 10; // même règle que le serveur (acces.js)

export default function Connexion({ premierLancement, onEntre }) {
  const [nom, setNom] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function entrer(demander) {
    setEnCours(true);
    setErreur(null);
    try {
      await demander();
      onEntre();
    } catch (e) {
      setErreur(`${e.message[0].toUpperCase()}${e.message.slice(1)}.`);
      setEnCours(false);
    }
  }

  function valider(e) {
    e.preventDefault();
    entrer(() => (premierLancement ? api.creerCompte({ nom, motDePasse }) : api.connecter({ motDePasse })));
  }

  return (
    <main className="porte">
      <div className="enseigne"><Logo taille={72} /><h1>Tempo</h1></div>
      <form onSubmit={valider}>
        {premierLancement
          ? <label>Prénom<input value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="given-name" maxLength={40} required /></label>
          : <input type="text" autoComplete="username" value="tempo" readOnly hidden />}
        <label>
          {premierLancement ? `Mot de passe (${MOT_DE_PASSE_MIN} caractères au moins)` : 'Mot de passe'}
          <input type="password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required
            autoComplete={premierLancement ? 'new-password' : 'current-password'} minLength={premierLancement ? MOT_DE_PASSE_MIN : undefined} />
        </label>
        {erreur && <p className="erreur" role="alert">{erreur}</p>}
        <button type="submit" className="bouton" disabled={enCours}>{premierLancement ? 'Créer mon accès' : 'Se connecter'}</button>
      </form>
      <button type="button" className="action" disabled={enCours} onClick={() => entrer(() => api.connecter({ demo: true }))}>Voir une démonstration</button>
    </main>
  );
}
