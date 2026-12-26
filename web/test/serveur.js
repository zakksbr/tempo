// Faux serveur : répond aux appels du site, et retient ce qu'il a reçu.
import { vi } from 'vitest';

const json = (corps, status = 200) => ({ status, ok: status < 400, json: async () => structuredClone(corps) });

// `routes` : { 'GET /api/matchs': corps, ou (envoyé) => corps, ou une Error pour un refus }
export function simuler(routes) {
  const recues = [];
  const defaut = {
    'GET /api/claude': { claude: false, qwen: false }, 'GET /api/debriefs': { debriefs: [], notes: [], niveaux: {}, conseils: [] }, 'GET /api/matchs': [],
    'GET /api/fiches': [], 'GET /api/quiz': [], 'GET /api/progres': { priorites: [], debriefsRetenus: 0 }, 'GET /api/enseignements': [],
  };
  const table = { ...defaut, ...routes };
  vi.stubGlobal('fetch', vi.fn(async (chemin, { method = 'GET', body } = {}) => {
    const envoye = body && method !== 'GET' ? JSON.parse(body) : undefined;
    recues.push([`${method} ${chemin}`, envoye]);
    const r = table[`${method} ${chemin}`];
    const corps = typeof r === 'function' ? await r(envoye) : r;
    if (corps instanceof Error) {
      if (corps.message === 'réseau') throw new TypeError('Failed to fetch');
      return json({ erreur: corps.message }, 400);
    }
    if (corps === undefined) return json({ erreur: 'adresse inconnue' }, 404);
    return corps === null ? { status: 204, ok: true } : json(corps);
  }));
  return { recues, table, envoyees: (route) => recues.filter(([r]) => r === route).map(([, corps]) => corps) };
}

export const MATCH = {
  id: 12, date: '2026-01-10T15:00', stade: 'Bel-Air', equipe_dom: 'LIL', equipe_ext: 'ROC', nom_dom: 'Entente des Lilas', nom_ext: '', couleur_dom: 2, couleur_ext: 1,
  competition: 1, categorie: 2, duree: 45, carton_blanc: false, role: 0, notes: 'N° 4521', bilan: '', ressenti: null, epreuve: 'D1', score_dom: null, score_ext: null, indemnite: 42.5,
  termine: true, aVenir: false, debrief: 'a_faire', score: [1, 0],
};
export const TIMELINE = [
  { id: 1, min: "12'", type: 'but', eq: 0, num: 9, score: '1-0', precision: '1-0', texte: '9 LIL · 1-0' },
  { id: 2, min: "45+2'", type: 'carton', couleur: 'R', motif: 'E4', eq: 1, num: 4, precision: 'Faute grossière', texte: '4 ROC' },
  { min: '45+3', type: 'fin', nom: '1re mi-temps', precision: 'arrêts 1:15', score: '1-0', texte: '1re mi-temps' },
];
