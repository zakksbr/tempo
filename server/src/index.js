// Démarrage du serveur Tempo.
//   TEMPO_PORT  port d'écoute (3000 par défaut)
//   TEMPO_BASE  fichier SQLite (../donnees/tempo.db par défaut, hors Git)
//   TEMPO_WEB   dossier du dashboard compilé (../web/dist par défaut)
// En HTTPS sur le tailnet : `tailscale serve --bg 3000` sur le serveur maison.
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { ouvrirBase } from './base.js';
import { creerApp } from './app.js';

const ici = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.TEMPO_PORT ?? 3000);
const base = process.env.TEMPO_BASE ?? resolve(ici, '../../donnees/tempo.db');
const web = process.env.TEMPO_WEB ?? resolve(ici, '../../web/dist');

const app = creerApp(ouvrirBase(base), { dossierWeb: web });
app.listen(port, () => {
  console.log(`Tempo : http://localhost:${port} (base ${base})`);
});
