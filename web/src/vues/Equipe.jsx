// Une équipe : couleur, nom complet, puis l'abréviation affichée sur la montre.
// Sans nom complet (match créé sur la montre) : l'abréviation seule.
import { PALETTE } from '../regles.js';

export default function Equipe({ nom, abreviation, couleur }) {
  return (
    <span className="equipe">
      <span className="carre" style={{ background: PALETTE[couleur] }} />
      <span className="nom">{nom || abreviation}</span>
      {nom && <span className="abreviation">{abreviation}</span>}
    </span>
  );
}
