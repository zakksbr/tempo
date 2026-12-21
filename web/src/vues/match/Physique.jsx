// Données physiques de l'arbitre, mesurées par la montre.
import Lignes from '../Lignes.jsx';

const kilometres = (metres) => `${(metres / 1000).toFixed(2).replace('.', ',')} km`;

export default function Physique({ donnees: d }) {
  return (
    <Lignes lignes={[
      ['Distance', d.distance != null ? kilometres(d.distance) : null],
      ['Cardio moyen', d.fcMoyenne],
      ['Cardio max', d.fcMax],
      ['Sprints à 18 km/h et plus', d.sprints],
      ['Vitesse max', d.sprints > 0 ? `${d.vitesseMax} km/h` : null],
      ['Distance en sprint', d.sprints > 0 ? `${d.distanceSprints} m` : null],
    ]} />
  );
}
