// Texte pas encore envoyé : il reste là si l'on change d'onglet ou de page avant de finir,
// par exemple pour vérifier une minute dans la timeline. Il part avec la fermeture du site.
import { useState } from 'react';

const brouillons = new Map();

export function useBrouillon(cle) {
  const [texte, setTexte] = useState(() => brouillons.get(cle) ?? '');
  return [texte, (nouveau) => {
    brouillons.set(cle, nouveau);
    setTexte(nouveau);
  }];
}
