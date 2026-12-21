// Notes d'après-match et ressenti, enregistrés sans bouton : peu après la
// dernière frappe, en quittant l'onglet ou quand l'appli passe en arrière-plan.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../api.js';
import { RESSENTIS } from '../../regles.js';
import Segments from '../Segments.jsx';

const DELAI_MS = 800;

export default function Notes({ m, onChange }) {
  const [etat, setEtat] = useState('');
  const aEnvoyer = useRef(null);
  const minuterie = useRef(null);
  const file = useRef(Promise.resolve());

  const envoyer = useCallback(() => {
    clearTimeout(minuterie.current);
    // l'un après l'autre : une réponse lente ne peut pas écraser un texte plus récent
    file.current = file.current.then(async () => {
      const bilan = aEnvoyer.current;
      if (!bilan) return;
      aEnvoyer.current = null;
      try {
        await api.noterBilan(m.id, bilan);
        if (!aEnvoyer.current) setEtat('Enregistré');
      } catch (e) {
        aEnvoyer.current ??= bilan;
        setEtat(`Pas enregistré : ${e.message}`);
      }
    });
  }, [m.id]);

  useEffect(() => {
    const quitter = () => { if (document.visibilityState === 'hidden') envoyer(); };
    document.addEventListener('visibilitychange', quitter);
    return () => {
      document.removeEventListener('visibilitychange', quitter);
      envoyer();
    };
  }, [envoyer]);

  function noter(changement) {
    const bilan = { bilan: m.bilan, ressenti: m.ressenti, ...changement };
    aEnvoyer.current = bilan;
    setEtat('');
    onChange(bilan);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(envoyer, DELAI_MS);
  }

  const enEchec = etat.startsWith('Pas');
  return (
    <div className="notes">
      <h2>Ressenti</h2>
      <Segments nom="Ressenti" options={RESSENTIS} valeur={m.ressenti == null ? null : m.ressenti - 1}
        onChoisir={(i) => noter({ ressenti: m.ressenti === i + 1 ? null : i + 1 })} />
      <h2><label htmlFor="bilan">Notes d'après-match</label></h2>
      <textarea id="bilan" rows={9} maxLength={5000} value={m.bilan} onChange={(e) => noter({ bilan: e.target.value })}
        placeholder="Ce qui a marché, ce qui est à revoir. Des numéros, aucun nom de joueur." />
      <p className={enEchec ? 'erreur' : 'etat'} role="status">
        {etat}{enEchec && <button type="button" className="action" onClick={envoyer}>Réessayer</button>}
      </p>
    </div>
  );
}
