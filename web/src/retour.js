// Retour sur Tempo après être passé ailleurs, par exemple dans Claude, qui a pu y écrire.
import { useEffect, useRef } from 'react';

export function useRetour(relire) {
  const appel = useRef(relire);
  appel.current = relire;
  useEffect(() => {
    const revenir = () => appel.current();
    window.addEventListener('focus', revenir);
    return () => window.removeEventListener('focus', revenir);
  }, []);
}
