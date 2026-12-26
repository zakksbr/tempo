// Serveur d'essai pour les tests : API réelle, base en mémoire, port libre.
import { ouvrirBase } from './src/base.js';
import { creerApp } from './src/app.js';

// `enveloppe(app, db)` : par exemple proteger (acces.js).
export async function demarrer({ enveloppe = (app) => app, ...options } = {}) {
  const db = ouvrirBase(':memory:');
  const serveur = enveloppe(creerApp(db, options), db).listen(0);
  await new Promise((ok) => { serveur.once('listening', ok); });
  const url = `http://localhost:${serveur.address().port}`;

  // Réponse complète. `corps` : objet envoyé en JSON, ou texte envoyé tel quel.
  async function brut(methode, chemin, corps, entetes = {}) {
    return fetch(url + chemin, {
      method: methode,
      headers: { ...(corps !== undefined && { 'Content-Type': 'application/json' }), ...entetes },
      body: corps === undefined || typeof corps === 'string' ? corps : JSON.stringify(corps),
    });
  }

  async function api(methode, chemin, corps, entetes) {
    const r = await brut(methode, `/api${chemin}`, corps, entetes);
    const texte = await r.text();
    return { status: r.status, corps: r.headers.get('content-type')?.includes('json') ? JSON.parse(texte) : texte };
  }

  return { db, url, brut, api, fermer: () => { serveur.closeAllConnections(); serveur.close(); } };
}

export const FICHE = { date: '2026-01-10T15:00', equipe_dom: 'AUR', equipe_ext: 'BRU' };

const DEBUT = 1_768_053_600; // 10/01/2026, 15:00 à Paris
export function compteRendu(reste = {}) {
  return {
    v: 1, matchId: null, debut: DEBUT, equipes: ['AUR', 'BRU'], couleurs: [0x2F80ED, 0xEB5757], categorie: 1, competition: 0, role: 0, duree: 45, cartonBlanc: true,
    periodes: [
      { type: 0, depart: 0, duree: 45, debut: DEBUT, fin: DEBUT + 46 * 60, arrets: 75, ta: 1 },
      { type: 1, depart: 45, duree: 45, debut: DEBUT + 61 * 60, fin: DEBUT + 109 * 60, arrets: 200, ta: 3 },
    ],
    journal: [
      { type: 'but', eq: 0, num: 9, min: '12', ts: DEBUT + 11 * 60 },
      { type: 'carton', eq: 1, num: 4, c: 'J', motif: 'A6', min: '60', ts: DEBUT + 75 * 60 },
    ],
    tab: null, sprints: [], issue: 'fini', ...reste,
  };
}

// Échanges d'un sujet, une fois la réponse en cours arrivée.
export async function attendreLaReponse({ api }, sujet) {
  for (let i = 0; i < 200; i += 1) {
    const { corps } = await api('GET', `/claude/${sujet}`);
    if (corps.length > 0 && corps.every((e) => e.etat === 'pret' || e.etat === 'echec')) return corps;
    await new Promise((ok) => { setTimeout(ok, 5); });
  }
  throw new Error('pas de réponse');
}
