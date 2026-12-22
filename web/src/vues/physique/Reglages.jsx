// Corrections : vraies heures des périodes, position du terrain sous les positions GPS.
// Le terrain est redessiné à chaque changement, rien n'est enregistré avant « Enregistrer ».
import { useState } from 'react';
import { api } from '../../api.js';
import { deplacer } from '../../terrain.js';

const NOMS = ['1re mi-temps', '2e mi-temps', '1re prolongation', '2e prolongation'];

function Curseur({ nom, unite, min, max, valeur, onChange }) {
  return (
    <label className="curseur">
      <span>{nom}</span><strong>{valeur} {unite}</strong>
      <input type="range" aria-label={`${nom} (${unite})`} min={min} max={max} value={valeur} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export default function Reglages({ matchId, analyse, onApercu, onAnalyse, onFermer }) {
  const [depart] = useState(analyse.terrain);
  const [r, setR] = useState({ angle: Math.round(depart.angle), long: 0, travers: 0, longueur: Math.round(depart.longueur), largeur: Math.round(depart.largeur) });
  const [periodes, setPeriodes] = useState(analyse.periodes);
  const [erreur, setErreur] = useState(null);

  const terrainDe = ({ angle, long, travers, longueur, largeur }) => deplacer({ ...depart, angle, longueur, largeur }, long, travers);

  const regler = (cle) => (valeur) => {
    const suivant = { ...r, [cle]: valeur };
    setR(suivant);
    onApercu(terrainDe(suivant));
  };

  const heure = (i, cle) => (e) => {
    const saisie = e.target.value;
    const valeur = saisie.length === 5 ? `${saisie}:00` : saisie;
    setPeriodes(periodes.map((p, k) => (k === i ? { ...p, [cle]: valeur } : p)));
  };

  async function envoyer(reglages) {
    try {
      onAnalyse(await api.reglerTrace(matchId, reglages));
    } catch (err) {
      setErreur(err.message);
    }
  }

  return (
    <form className="reglages" onSubmit={(e) => { e.preventDefault(); envoyer({ terrain: terrainDe(r), periodes }); }}>
      <h3>Terrain</h3>
      <Curseur nom="Sens" unite="°" min={0} max={359} valeur={r.angle} onChange={regler('angle')} />
      <Curseur nom="Vers la droite" unite="m" min={-40} max={40} valeur={r.long} onChange={regler('long')} />
      <Curseur nom="Vers le haut" unite="m" min={-40} max={40} valeur={r.travers} onChange={regler('travers')} />
      <Curseur nom="Longueur" unite="m" min={45} max={120} valeur={r.longueur} onChange={regler('longueur')} />
      <Curseur nom="Largeur" unite="m" min={30} max={90} valeur={r.largeur} onChange={regler('largeur')} />
      <h3>Heures de jeu</h3>
      {periodes.map((p, i) => (
        <div key={i} className="heures">
          <span>{NOMS[i]}</span>
          <input type="time" step="1" value={p.debut} onChange={heure(i, 'debut')} aria-label={`Coup d'envoi, ${NOMS[i]}`} required />
          <input type="time" step="1" value={p.fin} onChange={heure(i, 'fin')} aria-label={`Fin, ${NOMS[i]}`} required />
        </div>
      ))}
      <p className="aide">
        Enregistré par la montre de {analyse.enregistrement.debut} à {analyse.enregistrement.fin}.
        {periodes.length === 1 && (
          <button type="button" className="action" onClick={() => setPeriodes([...periodes, { debut: periodes[0].fin, fin: analyse.enregistrement.fin }])}>
            Ajouter la 2e mi-temps
          </button>
        )}
      </p>
      {erreur && <p className="erreur">{erreur}</p>}
      <div className="boutons">
        <button type="button" className="action" onClick={() => envoyer({ terrain: null, periodes: null })}>Tout recalculer</button>
        <button type="button" className="action" onClick={onFermer}>Annuler</button>
        <button type="submit" className="action fort">Enregistrer</button>
      </div>
    </form>
  );
}
