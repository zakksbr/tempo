// Rédaction demandée, en cours ou échouée.
import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { enCours } from '../../redactions.js';
import { depuis } from '../../regles.js';
import { Logo } from '../Logo.jsx';

export default function Attente({ redaction: r, faire }) {
  const [, avancer] = useState(0);
  const active = enCours(r);
  useEffect(() => {
    if (!active) return undefined;
    const minuterie = setInterval(() => avancer((n) => n + 1), 1000);
    return () => clearInterval(minuterie);
  }, [active]);

  const effacer = () => faire(() => api.effacerRedaction(r.id));
  if (r.etat === 'echec') {
    return (
      <div className="attente">
        <p className="erreur">Brouillon raté : {r.erreur}.</p>
        <button type="button" className="action" onClick={() => faire(() => api.relancerRedaction(r.id))}>Réessayer</button>
        <button type="button" className="action" onClick={effacer}>Abandonner</button>
      </div>
    );
  }
  return (
    <div className="attente" role="status">
      <Logo taille={32} anime />
      <p>
        {r.etat === 'attente' || !r.debut_le ? 'En attente de Qwen.' : `Qwen écrit depuis ${depuis(r.debut_le)}.`} Compter quelques minutes.
        Vous pouvez fermer l'appli, le brouillon sera là.
      </p>
      <button type="button" className="action" onClick={effacer}>Arrêter</button>
    </div>
  );
}
