// Ce que Claude propose d'ajouter à Tempo : rien n'est écrit avant l'appui.
import { useState } from 'react';
import { CRITERES, NIVEAUX, THEMES } from '../../regles.js';
import Paragraphes from '../Paragraphes.jsx';

const nomDuTheme = (cle) => THEMES.find((t) => t.cle === cle)?.nom;

// Proposition -> { titre, texte }
function decrire(p) {
  switch (p.type) {
    case 'debrief': return { titre: `Débrief, ${nomDuTheme(p.theme)}`, texte: [p.constat, p.a_travailler && `À travailler : ${p.a_travailler}`].filter(Boolean).join('\n') };
    case 'critere': return { titre: 'Grille', texte: `${CRITERES.find((c) => c.cle === p.critere).nom} : ${NIVEAUX[p.niveau - 1].nom.toLowerCase()}\n${p.raison}` };
    case 'exercice': return { titre: `Exercice, ${nomDuTheme(p.theme)}`, texte: p.texte };
    default: return { titre: 'À retenir', texte: p.texte };
  }
}

export default function Proposition({ proposition: p, onAjouter }) {
  const [envoi, setEnvoi] = useState(false);
  const { titre, texte } = decrire(p);
  const ajouter = async () => {
    setEnvoi(true);
    await onAjouter();
    setEnvoi(false);
  };
  return (
    <div className="a-ajouter">
      <div><strong>{titre}</strong><Paragraphes texte={texte} /></div>
      {p.gardee ? <span className="precision">Ajouté</span>
        : <button type="button" className="action fort" disabled={envoi} onClick={ajouter}>Ajouter</button>}
    </div>
  );
}
