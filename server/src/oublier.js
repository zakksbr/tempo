// Mot de passe oublié : efface le compte et les connexions, jamais les matchs. Tempo redemande
// ensuite un mot de passe, comme au premier lancement.
// Avec Docker : docker compose exec tempo node src/oublier.js
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ouvrirBase } from './base.js';

const ici = dirname(fileURLToPath(import.meta.url));
const db = ouvrirBase(process.env.TEMPO_BASE ?? resolve(ici, '../../donnees/tempo.db'));
db.exec('DELETE FROM sessions; DELETE FROM compte;');
db.close();
console.log('Compte effacé. Ouvrez Tempo pour choisir un nouveau mot de passe.');
