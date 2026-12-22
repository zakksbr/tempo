// Brouillons de Qwen pour un match : demandés, puis relus. Tant qu'un texte est en
// cours de rédaction, le serveur est interrogé toutes les 3 secondes.
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const INTERVALLE_MS = 3000;
export const enCours = (r) => r.etat === 'attente' || r.etat === 'en_cours';

// `type` : 'debrief' ou 'rapport'. `branche` : false tant que Qwen n'est pas joignable par le serveur.
export function useRedactions(matchId, type) {
  const [branche, setBranche] = useState(false);
  const [toutes, setToutes] = useState([]);
  const [erreur, setErreur] = useState(null);

  const relire = useCallback(() => api.redactions(matchId).then(setToutes).catch(() => {}), [matchId]);

  useEffect(() => {
    api.redacteur().then((r) => setBranche(r != null)).catch(() => {});
    relire();
  }, [relire]);

  const attendue = toutes.some(enCours);
  useEffect(() => {
    if (!attendue) return undefined;
    const minuterie = setInterval(relire, INTERVALLE_MS);
    return () => clearInterval(minuterie);
  }, [attendue, relire]);

  // Lance un appel, puis relit la liste. Renvoie false en cas d'échec.
  const faire = useCallback(async (appel) => {
    setErreur(null);
    try {
      await appel();
      await relire();
      return true;
    } catch (e) {
      setErreur(e.message);
      return false;
    }
  }, [relire]);

  return { branche, redactions: toutes.filter((r) => r.type === type), erreur, faire };
}
