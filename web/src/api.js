// Appels à l'API du serveur Tempo (même adresse que le dashboard).
async function appel(chemin, options = {}) {
  const r = await fetch(chemin, {
    ...options,
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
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
  supprimer: (id) => appel(`/api/matchs/${id}`, { method: 'DELETE' }),
  montre: () => appel('/api/montre'),
  lienExport: (id) => `/api/matchs/${id}/export`,
};
