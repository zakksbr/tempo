// "point fort", "mitigé", "à corriger", dans sa couleur.
import { EVALUATIONS } from '../../regles.js';

export const CLASSES_EVALUATION = ['', 'a-corriger', 'mitige', 'point-fort'];

export function Evaluation({ valeur }) {
  if (valeur == null) return null;
  return <span className={`evaluation ${CLASSES_EVALUATION[valeur]}`}>{EVALUATIONS[valeur - 1].toLowerCase()}</span>;
}
