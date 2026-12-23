// Appels à l'API du serveur Tempo (même adresse que le dashboard).
// `body` : objet envoyé en JSON ; `texte` : contenu d'un fichier.
async function appel(chemin, { method, body, texte } = {}) {
  const r = await fetch(chemin, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : texte != null ? { 'Content-Type': 'application/xml' } : undefined,
    body: body ? JSON.stringify(body) : texte,
  });
  if (r.status === 204) return null;
  const corps = await r.json().catch(() => null);
  if (!r.ok) {
    const message = corps?.erreurs?.join(', ') ?? corps?.erreur ?? `erreur ${r.status}`;
    throw new Error(message);
  }
  return corps;
}

export const api = {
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
  noterDebrief: (id, theme, debrief) => appel(`/api/matchs/${id}/debrief/${theme}`, { method: 'PUT', body: debrief }),
  noterCritere: (id, critere, note) => appel(`/api/matchs/${id}/notes/${critere}`, { method: 'PUT', body: note }),
  confirmerNotes: (id) => appel(`/api/matchs/${id}/notes/confirmer`, { method: 'POST' }),
  debriefs: () => appel('/api/debriefs'),
  ajouterConseil: (conseil) => appel('/api/conseils', { method: 'POST', body: conseil }),
  modifierConseil: (id, changement) => appel(`/api/conseils/${id}`, { method: 'PUT', body: changement }),
  supprimerConseil: (id) => appel(`/api/conseils/${id}`, { method: 'DELETE' }),
  claude: () => appel('/api/claude'),
  discussion: (sujet) => appel(`/api/claude/${sujet}`),
  demanderAClaude: (sujet, question) => appel(`/api/claude/${sujet}`, { method: 'POST', body: { question } }),
  ajouterProposition: (id, n) => appel(`/api/claude/echanges/${id}/garder`, { method: 'POST', body: { n } }),
  effacerEchange: (id) => appel(`/api/claude/echanges/${id}`, { method: 'DELETE' }),
  enseignements: () => appel('/api/enseignements'),
  oublier: (id) => appel(`/api/enseignements/${id}`, { method: 'DELETE' }),
  progres: () => appel('/api/progres'),
  bilans: () => appel('/api/bilans'),
  demanderBilan: () => appel('/api/bilans', { method: 'POST' }),
  redacteur: () => appel('/api/redacteur'),
  redactions: (id) => appel(`/api/matchs/${id}/redactions`),
  rediger: (id, demande) => appel(`/api/matchs/${id}/redactions`, { method: 'POST', body: demande }),
  relireRedaction: (n, changement) => appel(`/api/redactions/${n}`, { method: 'PUT', body: changement }),
  garderProposition: (n, proposition) => appel(`/api/redactions/${n}/garder`, { method: 'POST', body: proposition }),
  relancerRedaction: (n) => appel(`/api/redactions/${n}/relancer`, { method: 'POST' }),
  effacerRedaction: (n) => appel(`/api/redactions/${n}`, { method: 'DELETE' }),
  supprimer: (id) => appel(`/api/matchs/${id}`, { method: 'DELETE' }),
  montre: () => appel('/api/montre'),
  lienExport: (id) => `/api/matchs/${id}/export`,
};
