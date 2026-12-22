// Dépôt du fichier exporté de Garmin Connect.
import { useRef, useState } from 'react';
import { api } from '../../api.js';

export default function FichierGps({ matchId, libelle, onAnalyse }) {
  const champ = useRef(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function envoyer(e) {
    const fichier = e.target.files[0];
    e.target.value = '';
    if (!fichier) return;
    setEnvoi(true);
    setErreur(null);
    try {
      onAnalyse(await api.envoyerTrace(matchId, fichier));
    } catch (err) {
      setErreur(err.message);
    }
    setEnvoi(false);
  }

  return (
    <>
      <button type="button" className="action" disabled={envoi} onClick={() => champ.current.click()}>
        {envoi ? 'Calcul en cours' : libelle}
      </button>
      <input ref={champ} type="file" accept=".tcx,.gpx" hidden onChange={envoyer} />
      {erreur && <p className="erreur">{erreur}</p>}
    </>
  );
}
