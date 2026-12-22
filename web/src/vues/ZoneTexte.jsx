// Zone de texte dont la hauteur suit le contenu.
import { useLayoutEffect, useRef } from 'react';

export default function ZoneTexte({ valeur, onChange, ...attributs }) {
  const zone = useRef(null);
  useLayoutEffect(() => {
    zone.current.style.height = 'auto';
    zone.current.style.height = `${zone.current.scrollHeight}px`;
  }, [valeur]);
  return <textarea ref={zone} value={valeur} onChange={(e) => onChange(e.target.value)} {...attributs} />;
}
