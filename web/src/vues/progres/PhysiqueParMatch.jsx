// Une mesure Garmin, match par match : 1re et 2e mi-temps l'une sous l'autre, valeur écrite.
import { useState } from 'react';
import { jourCourt, nomDom, nomExt } from '../../regles.js';
import Segments from '../Segments.jsx';

const km = (m) => (m / 1000).toFixed(1).replace('.', ',');
const MESURES = [
  { nom: 'Intensité', cle: 'hauteIntensite', legende: 'Mètres courus au-dessus de 18 km/h', ecrire: (v) => `${v} m` },
  { nom: 'Distance', cle: 'distance', legende: 'Distance parcourue', ecrire: (v) => `${km(v)} km` },
  { nom: 'Cardio', cle: 'fcMoyenne', legende: 'Battements par minute, en moyenne', ecrire: (v) => String(v) },
];
const MITEMPS = ['1re', '2e'];

export default function PhysiqueParMatch({ physique, matchs }) {
  const [choix, setChoix] = useState(0);
  if (physique.length === 0) return null;
  const { cle, legende, ecrire } = MESURES[choix];
  const lignes = physique.map((p) => ({ m: matchs.find((m) => m.id === p.match), valeurs: p.periodes.slice(0, 2).map((x) => x[cle]) }))
    .filter(({ m }) => m).reverse();
  const maximum = Math.max(1, ...lignes.flatMap((l) => l.valeurs));
  return (
    <section>
      <h2>Physique, match par match</h2>
      <Segments nom="Mesure" options={MESURES.map((x) => x.nom)} valeur={choix} onChoisir={setChoix} />
      <p className="legende">{legende}</p>
      {lignes.map(({ m, valeurs }) => (
        <a key={m.id} className="barres" href={`#/match/${m.id}`}>
          <span className="nom">{nomDom(m)} - {nomExt(m)}<span className="precision">{jourCourt(m.date)}</span></span>
          {valeurs.map((v, i) => (
            <span key={MITEMPS[i]} className="barre-valeur">
              <span className="precision">{MITEMPS[i]}</span>
              <span className="piste"><span className={`remplie mitemps-${i + 1}`} style={{ width: `${((v ?? 0) / maximum) * 100}%` }} /></span>
              <span className="valeur">{v == null ? '-' : ecrire(v)}</span>
            </span>
          ))}
        </a>
      ))}
    </section>
  );
}
