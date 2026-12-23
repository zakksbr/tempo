// Discussion avec Claude sur un sujet ('saison', 'match-12' ou 'theme-placement'). Tant qu'il
// répond, le serveur est interrogé toutes les 2 secondes.
import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

const INTERVALLE_MS = 2000;
export const enReponse = (e) => e.etat === 'attente' || e.etat === 'en_cours';

export function useDiscussion(sujet) {
  const [branche, setBranche] = useState(false);
  const [echanges, setEchanges] = useState([]);
  const [erreur, setErreur] = useState(null);

  const relire = useCallback(() => api.discussion(sujet).then(setEchanges).catch(() => {}), [sujet]);
  useEffect(() => {
    api.claude().then((c) => setBranche(c !== null)).catch(() => {});
    relire();
  }, [relire]);

  const attendue = echanges.some(enReponse);
  useEffect(() => {
    if (!attendue) return undefined;
    const minuterie = setInterval(relire, INTERVALLE_MS);
    return () => clearInterval(minuterie);
  }, [attendue, relire]);

  // Lance un appel, puis relit la discussion. Renvoie sa réponse, ou null en cas d'échec.
  const faire = useCallback(async (appel) => {
    setErreur(null);
    try {
      const recu = await appel();
      await relire();
      return recu ?? {};
    } catch (e) {
      setErreur(e.message);
      return null;
    }
  }, [relire]);

  return { branche, echanges, attendue, erreur, faire };
}
