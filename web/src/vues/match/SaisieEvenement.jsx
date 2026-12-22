// Saisie d'un événement de la timeline, à la place de sa ligne ou sous la timeline.
// `ligne` : événement à corriger, ou null pour un nouveau.
import { useState } from 'react';
import { MOTIFS } from '../../regles.js';
import Segments from '../Segments.jsx';

const TYPES = [
  { cle: 'but', nom: 'But', titre: 'Corriger le but' },
  { cle: 'carton', nom: 'Carton', titre: 'Corriger le carton' },
  { cle: 'remplacement', nom: 'Changement', titre: 'Corriger le changement' },
  { cle: 'blessure', nom: 'Blessure', titre: 'Corriger la blessure' },
];
const COULEURS = [{ cle: 'J', nom: 'Jaune' }, { cle: 'R', nom: 'Rouge' }, { cle: 'B', nom: 'Blanc' }];

function depuis(ligne) {
  if (!ligne) return { type: 'but', eq: null, minute: '', ajoutees: '', num: '', entrant: '', c: 'J', motif: '' };
  const [minute, ajoutees = ''] = ligne.min.replace("'", '').split('+');
  return {
    type: ligne.type, eq: ligne.eq, minute, ajoutees,
    num: ligne.num ?? '', entrant: ligne.entrant ?? '', c: ligne.couleur ?? 'J', motif: ligne.motif ?? '',
  };
}

function Nombre({ nom, valeur, onChange, ...reste }) {
  return (
    <label className="nombre"><span>{nom}</span>
      <input type="number" inputMode="numeric" min={1} max={99} value={valeur} onChange={(e) => onChange(e.target.value)} {...reste} /></label>
  );
}

export default function SaisieEvenement({ ligne, equipes, onEnregistrer, onSupprimer, onFermer }) {
  const [e, setE] = useState(() => depuis(ligne));
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const maj = (cle) => (valeur) => setE((x) => ({ ...x, [cle]: valeur }));

  async function lancer(action) {
    setEnvoi(true);
    setErreur(null);
    try {
      await action();
    } catch (err) {
      setErreur(err.message);
      setEnvoi(false);
    }
  }

  function valider(evt) {
    evt.preventDefault();
    if (e.eq == null) return setErreur('Choisissez l\'équipe');
    const { minute, ajoutees, ...reste } = e;
    return lancer(() => onEnregistrer({ ...reste, min: ajoutees ? `${minute}+${ajoutees}` : String(minute) }));
  }

  const motifs = Object.entries(MOTIFS).filter(([code]) => code.startsWith(e.c === 'R' ? 'E' : 'A'));
  return (
    <form className="saisie-evenement" onSubmit={valider}>
      <h3>{ligne ? TYPES.find((t) => t.cle === ligne.type).titre : 'Ajouter un événement'}</h3>
      {!ligne && (
        <Segments nom="Type" options={TYPES.map((t) => t.nom)} valeur={TYPES.findIndex((t) => t.cle === e.type)} onChoisir={(i) => maj('type')(TYPES[i].cle)} />
      )}
      <Segments nom="Équipe" options={equipes} valeur={e.eq} onChoisir={maj('eq')} />
      {e.type === 'carton' && (
        <Segments nom="Couleur" options={COULEURS.map((c) => c.nom)} valeur={COULEURS.findIndex((c) => c.cle === e.c)}
          onChoisir={(i) => setE((x) => ({ ...x, c: COULEURS[i].cle, motif: '' }))} />
      )}
      <div className="nombres">
        <Nombre nom="Minute" valeur={e.minute} onChange={maj('minute')} max={120} required />
        <Nombre nom="Temps add." valeur={e.ajoutees} onChange={maj('ajoutees')} placeholder="+" aria-label="Temps additionnel" />
        <Nombre nom={e.type === 'remplacement' ? 'Sort' : 'Numéro'} valeur={e.num} onChange={maj('num')} placeholder="?" />
        {e.type === 'remplacement' && <Nombre nom="Entre" valeur={e.entrant} onChange={maj('entrant')} placeholder="?" />}
      </div>
      {e.type === 'carton' && e.c !== 'B' && (
        <label className="motif"><span>Motif</span>
          <select value={e.motif} onChange={(evt) => maj('motif')(evt.target.value)}>
            <option value="">Non noté</option>
            {motifs.map(([code, nom]) => <option key={code} value={code}>{nom}</option>)}
          </select></label>
      )}
      {erreur && <p className="erreur">{erreur}</p>}
      <div className="boutons">
        {ligne && <button type="button" className="action danger" disabled={envoi} onClick={() => lancer(onSupprimer)}>Supprimer</button>}
        <button type="button" className="action" onClick={onFermer}>Annuler</button>
        <button type="submit" className="action fort" disabled={envoi}>Enregistrer</button>
      </div>
    </form>
  );
}
