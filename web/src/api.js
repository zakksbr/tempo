// Appels à l'API du serveur Tempo (même adresse que le dashboard).
// Signal envoyé quand le serveur ne reconnaît plus la connexion (voir Acces.jsx).
export const DECONNECTE = 'tempo:deconnecte';

// `body` : objet envoyé en JSON ; `texte` : contenu d'un fichier.
async function appel(chemin, { method, body, texte } = {}) {
  const r = await fetch(chemin, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : texte != null ? { 'Content-Type': 'application/xml' } : undefined,
    body: body ? JSON.stringify(body) : texte,
  }).catch(() => { throw new Error('pas de réponse, vérifiez Tailscale'); });
  if (r.status === 204) return null;
  const corps = await r.json().catch(() => null);
  if (r.status === 401 && chemin !== '/api/connexion') window.dispatchEvent(new Event(DECONNECTE));
  if (!r.ok) {
    const message = corps?.erreurs?.join(', ') ?? corps?.erreur ?? `erreur ${r.status}`;
    throw new Error(message);
  }
  return corps;
}

export const api = {
  compte: () => appel('/api/compte'),
  creerCompte: (compte) => appel('/api/compte', { method: 'POST', body: compte }),
  connecter: (acces) => appel('/api/connexion', { method: 'POST', body: acces }),
  deconnecter: () => appel('/api/connexion', { method: 'DELETE' }),
  accueil: (fiche) => appel(`/api/accueil${fiche ? `?fiche=${fiche}` : ''}`),
  ajouterEcheance: (echeance) => appel('/api/echeances', { method: 'POST', body: echeance }),
  modifierEcheance: (id, echeance) => appel(`/api/echeances/${id}`, { method: 'PUT', body: echeance }),
  supprimerEcheance: (id) => appel(`/api/echeances/${id}`, { method: 'DELETE' }),
  matchs: () => appel('/api/matchs'),
  match: (id) => appel(`/api/matchs/${id}`),
  creer: (fiche) => appel('/api/matchs', { method: 'POST', body: fiche }),
  modifier: (id, fiche) => appel(`/api/matchs/${id}`, { method: 'PUT', body: fiche }),
  noterBilan: (id, bilan) => appel(`/api/matchs/${id}/bilan`, { method: 'PUT', body: bilan }),
  ajouterEvenement: (id, evenement) => appel(`/api/matchs/${id}/evenements`, { method: 'POST', body: evenement }),
  corrigerEvenement: (id, n, evenement) => appel(`/api/matchs/${id}/evenements/${n}`, { method: 'PUT', body: evenement }),
  supprimerEvenement: (id, n) => appel(`/api/matchs/${id}/evenements/${n}`, { method: 'DELETE' }),
  retablirTimeline: (id) => appel(`/api/matchs/${id}/evenements`, { method: 'DELETE' }),
  physique: (id) => appel(`/api/matchs/${id}/physique`),
  envoyerTrace: async (id, fichier) => {
    const texte = await fichier.text();
    return appel(`/api/matchs/${id}/trace?nom=${encodeURIComponent(fichier.name)}`, { method: 'PUT', texte });
  },
  reglerTrace: (id, reglages) => appel(`/api/matchs/${id}/trace/reglages`, { method: 'PUT', body: reglages }),
  noterCritere: (id, critere, note) => appel(`/api/matchs/${id}/notes/${critere}`, { method: 'PUT', body: note }),
  validerDebrief: (id) => appel(`/api/matchs/${id}/valider`, { method: 'POST' }),
  debriefs: () => appel('/api/debriefs'),
  ajouterConseil: (conseil) => appel('/api/conseils', { method: 'POST', body: conseil }),
  modifierConseil: (id, changement) => appel(`/api/conseils/${id}`, { method: 'PUT', body: changement }),
  supprimerConseil: (id) => appel(`/api/conseils/${id}`, { method: 'DELETE' }),
  branches: () => appel('/api/claude'),
  discussion: (sujet) => appel(`/api/claude/${sujet}`),
  demander: (sujet, question, choix) => appel(`/api/claude/${sujet}`, { method: 'POST', body: { question, choix } }),
  traiterAGarder: (id, n, garder) => appel(`/api/claude/echanges/${id}/a-garder/${n}`, { method: 'PUT', body: { garder } }),
  effacerEchange: (id) => appel(`/api/claude/echanges/${id}`, { method: 'DELETE' }),
  enseignements: () => appel('/api/enseignements'),
  oublier: (id) => appel(`/api/enseignements/${id}`, { method: 'DELETE' }),
  fiches: () => appel('/api/fiches'),
  corrigerFiche: (id, texte) => appel(`/api/fiches/${id}`, { method: 'PUT', body: { texte } }),
  lienSchema: (id) => `/api/fiches/${id}/schema`,
  preparation: (id) => appel(`/api/matchs/${id}/preparation`),
  cocher: (id, etape, fait) => appel(`/api/matchs/${id}/preparation`, { method: 'PUT', body: { etape, fait } }),
  quiz: () => appel('/api/quiz'),
  repondre: (id, juste, choisi) => appel(`/api/quiz/${id}/reponses`, { method: 'POST', body: { juste, choisi } }),
  progres: () => appel('/api/progres'),
  rapports: (id) => appel(`/api/matchs/${id}/rapports`),
  rediger: (id, demande) => appel(`/api/matchs/${id}/rapports`, { method: 'POST', body: demande }),
  retoucherRapport: (id, texte) => appel(`/api/rapports/${id}`, { method: 'PUT', body: { texte } }),
  relancerRapport: (id, choix) => appel(`/api/rapports/${id}/relancer`, { method: 'POST', body: { choix } }),
  effacerRapport: (id) => appel(`/api/rapports/${id}`, { method: 'DELETE' }),
  supprimer: (id) => appel(`/api/matchs/${id}`, { method: 'DELETE' }),
  montre: () => appel('/api/montre'),
  sauvegardes: () => appel('/api/sauvegardes'),
  lienExport: (id) => `/api/matchs/${id}/export`,
};
