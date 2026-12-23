// Ce que Claude (ou Qwen à sa place) écrit : une discussion, ou les rapports d'un match. Tant
// qu'une réponse est attendue, le serveur est interrogé toutes les 2 secondes.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

const INTERVALLE_MS = 2000;
export const enAttente = (r) => r.etat === 'attente' || r.etat === 'en_cours';

// `lire(cle)` : la liste à suivre. `onFini()` : une réponse attendue est arrivée.
export function useReponses(lire, cle, onFini) {
  const [branche, setBranche] = useState({ claude: false, qwen: false });
  const [liste, setListe] = useState([]);
  const [erreur, setErreur] = useState(null);

  const relire = useCallback(() => lire(cle).then(setListe).catch(() => {}), [lire, cle]);
  useEffect(() => {
    api.branches().then(setBranche).catch(() => {});
    relire();
  }, [relire]);

  const attendue = liste.some(enAttente);
  useEffect(() => {
    if (!attendue) return undefined;
    const minuterie = setInterval(relire, INTERVALLE_MS);
    return () => clearInterval(minuterie);
  }, [attendue, relire]);

  const fini = useRef(onFini);
  fini.current = onFini;
  const attendait = useRef(false);
  useEffect(() => {
    if (attendait.current && !attendue) fini.current?.();
    attendait.current = attendue;
  }, [attendue]);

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

  return { branche, liste, attendue, erreur, faire };
}
