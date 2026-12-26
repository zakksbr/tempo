// Enregistrement sans bouton : peu après la dernière frappe, en quittant
// l'écran ou quand l'appli passe en arrière-plan.
import { useCallback, useEffect, useRef, useState } from 'react';

const DELAI_MS = 800;

// `envoyer(valeur)` : appel au serveur. Renvoie `noter(valeur)`, à appeler à chaque
// changement, l'état à afficher et `reessayer` après un échec.
export function useEnregistrement(envoyer) {
  const [etat, setEtat] = useState({ texte: '', echec: false });
  const appel = useRef(envoyer);
  appel.current = envoyer;
  const aEnvoyer = useRef(null);
  const minuterie = useRef(null);
  const file = useRef(Promise.resolve());

  const vider = useCallback(() => {
    clearTimeout(minuterie.current);
    // l'un après l'autre : une réponse lente ne peut pas écraser un texte plus récent
    file.current = file.current.then(async () => {
      const valeur = aEnvoyer.current;
      if (valeur === null) return;
      aEnvoyer.current = null;
      try {
        await appel.current(valeur);
        if (aEnvoyer.current === null) setEtat({ texte: 'Enregistré', echec: false });
      } catch (e) {
        aEnvoyer.current ??= valeur;
        setEtat({ texte: `Pas enregistré : ${e.message}`, echec: true });
      }
    });
  }, []);

  useEffect(() => {
    const cacher = () => { if (document.visibilityState === 'hidden') vider(); };
    document.addEventListener('visibilitychange', cacher);
    return () => {
      document.removeEventListener('visibilitychange', cacher);
      vider();
    };
  }, [vider]);

  const noter = useCallback((valeur) => {
    aEnvoyer.current = valeur;
    setEtat({ texte: '', echec: false });
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(vider, DELAI_MS);
  }, [vider]);

  return { noter, etat, reessayer: vider };
}
