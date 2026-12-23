// Exercice et conclusion tirés d'une réponse. `action` : { nom, garder } d'un geste sur chacun.
import { api } from '../../api.js';

const TITRES = { exercice: 'À travailler', retenir: 'À retenir' };

// Dernière réponse qui en contient : une réponse corrigée remplace la précédente.
export const derniereAGarder = (liste) => liste.findLast((e) => e.aGarder.length > 0);
export const resteAGarder = (liste) => derniereAGarder(liste)?.aGarder.some((p) => p.etat === 'propose') ?? false;

export default function AGarder({ discussion: { liste, faire }, action, onFait }) {
  const echange = derniereAGarder(liste);
  if (!echange) return null;
  const traiter = async (n) => {
    if (await faire(() => api.traiterAGarder(echange.id, n, action.garder)) && action.garder) onFait?.();
  };
  return echange.aGarder.map((p, n) => p.etat !== 'ecarte' && (
    <div key={p.type} className="a-garder">
      <p><strong>{TITRES[p.type]} :</strong> {p.texte}</p>
      {p.etat === 'garde' ? <span className="precision">Gardé</span>
        : <button type="button" className="action" onClick={() => traiter(n)}>{action.nom}</button>}
    </div>
  ));
}
