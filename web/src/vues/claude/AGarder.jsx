// Ce qu'une réponse propose d'ajouter à Tempo. `action` : { nom, garder } d'un geste sur chacun.
import { api } from '../../api.js';
import { CRITERES, NIVEAUX } from '../../regles.js';

const TITRES = { exercice: 'À travailler', retenir: 'À retenir', critere: 'Grille' };

const texteDe = (p) => (p.type === 'critere'
  ? `${CRITERES.find((c) => c.cle === p.critere).nom} passe en « ${NIVEAUX[p.niveau - 1].nom.toLowerCase()} ». ${p.texte}`
  : p.texte);

// Le plus récent de chaque genre. Un changement de niveau déjà gardé se lit dans la grille.
function aMontrer(liste) {
  const parGenre = new Map();
  for (const e of liste) {
    e.aGarder.forEach((p, n) => {
      if (p.etat === 'propose' || p.etat === 'garde') parGenre.set(`${p.type}-${p.critere ?? ''}`, { ...p, n, echange: e.id });
    });
  }
  return [...parGenre.values()].filter((p) => p.etat === 'propose' || p.type !== 'critere');
}

export const resteAGarder = (liste) => liste.some((e) => e.aGarder.some((p) => p.etat === 'propose'));

export default function AGarder({ discussion: { liste, faire }, action, onFait }) {
  const traiter = async (p) => {
    if (await faire(() => api.traiterAGarder(p.echange, p.n, action.garder)) && action.garder) onFait?.();
  };
  return aMontrer(liste).map((p) => (
    <div key={`${p.type}-${p.critere}`} className="a-garder">
      <p><strong>{TITRES[p.type]} :</strong> {texteDe(p)}</p>
      {p.etat === 'garde' ? <span className="precision">Gardé</span>
        : <button type="button" className="action" onClick={() => traiter(p)}>{action.nom}</button>}
    </div>
  ));
}
