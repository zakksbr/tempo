// Dernières étapes communes à l'API et à son accès : adresse inconnue, puis erreur. Toujours en JSON,
// lisible par le site, l'appli iPhone et la montre.
const MESSAGES = { 400: 'demande illisible', 413: 'envoi trop volumineux' };

export const adresseInconnue = (req, res) => res.status(404).json({ erreur: 'adresse inconnue' });

// Quatre paramètres : c'est ainsi qu'Express reconnaît une gestion d'erreur.
export function repondreErreur(err, req, res, next) {
  if (res.headersSent) return next(err);
  const statut = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (statut === 500) console.error(err);
  res.status(statut).json({ erreur: MESSAGES[statut] ?? (statut === 500 ? 'erreur du serveur' : 'demande refusée') });
}
