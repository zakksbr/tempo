// Textes de Qwen, pour un match ou pour la saison : demandés, puis relus. Tant qu'un texte est en
// cours de rédaction, le serveur est interrogé toutes les 3 secondes.
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const INTERVALLE_MS = 3000;
export const enCours = (r) => r.etat === 'attente' || r.etat === 'en_cours';

// `type` : 'debrief' ou 'rapport' d'un match, ou 'bilan' (sans match).
// `redacteur` : { modele, exemples }, ou null si Qwen n'est pas branché au serveur.
export function useRedactions(matchId, type) {
  const [redacteur, setRedacteur] = useState(null);
  const [toutes, setToutes] = useState([]);
  const [erreur, setErreur] = useState(null);

  const relire = useCallback(() => Promise.all([api.redacteur(), matchId == null ? api.bilans() : api.redactions(matchId)])
    .then(([r, liste]) => { setRedacteur(r); setToutes(liste); })
    .catch(() => {}), [matchId]);

  useEffect(() => {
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

  return { redacteur, redactions: toutes.filter((r) => r.type === type), erreur, faire };
}
