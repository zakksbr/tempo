// Démarrage du serveur Tempo.
//   TEMPO_PORT  port d'écoute (3000 par défaut)
//   TEMPO_BASE  fichier SQLite (../donnees/tempo.db par défaut, hors Git)
//   TEMPO_WEB   dossier du dashboard compilé (../web/dist par défaut)
// En HTTPS sur le tailnet : `tailscale serve --bg 3000` sur le serveur maison.
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { ouvrirBase } from './base.js';
import { creerClaude } from './agent.js';
import { creerApp } from './app.js';
import { creerRedacteur } from './redacteur.js';

const ici = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.TEMPO_PORT ?? 3000);
const base = process.env.TEMPO_BASE ?? resolve(ici, '../../donnees/tempo.db');
const web = process.env.TEMPO_WEB ?? resolve(ici, '../../web/dist');

// Claude fait le travail, avec le jeton de l'abonnement (claude setup-token) ; Qwen le remplace
// quand il n'est pas disponible. Sans l'un ni l'autre, Tempo marche, la grille se remplit à la main.
const { CLAUDE_CODE_OAUTH_TOKEN: jeton, TEMPO_OLLAMA: ollama } = process.env;
const claude = jeton ? creerClaude({ jeton, adresse: `http://127.0.0.1:${port}`, modele: process.env.TEMPO_CLAUDE_MODELE || 'sonnet' }) : null;
const qwen = ollama ? creerRedacteur({ url: ollama, modele: process.env.TEMPO_MODELE || 'qwen3.5:4b' }) : null;

const app = creerApp(ouvrirBase(base), { dossierWeb: web, claude, qwen });
app.listen(port, () => {
  console.log(`Tempo : http://localhost:${port} (base ${base})`);
});
