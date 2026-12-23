// Réponse en cours : qui écrit, depuis quand. On peut fermer l'appli, elle sera là au retour.
import { useEffect, useState } from 'react';
import { depuis } from '../../regles.js';
import { Logo } from '../Logo.jsx';

function phrase({ choix, par, debut_le }) {
  if (!debut_le) return 'Une autre demande se termine.';
  const relais = choix === 'claude' ? ' à la place de Claude' : '';
  if (par === 'qwen') return `Qwen écrit${relais}, ${depuis(debut_le)}. Comptez plusieurs minutes, vous pouvez fermer l'appli.`;
  return `Claude écrit, ${depuis(debut_le)}.`;
}

export default function Attente({ reponse, onArreter }) {
  const [, avancer] = useState(0);
  useEffect(() => {
    const minuterie = setInterval(() => avancer((n) => n + 1), 1000);
    return () => clearInterval(minuterie);
  }, []);
  return (
    <div className="attente" role="status">
      <Logo taille={32} anime />
      <p>{phrase(reponse)}</p>
      <button type="button" className="action" onClick={onArreter}>Arrêter</button>
    </div>
  );
}
