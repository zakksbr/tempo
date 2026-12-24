// Claude, appelé avec l'abonnement de l'arbitre par Claude Code en mode non interactif.
// Il lit Tempo avec le connecteur mcp/, en lecture seule, et n'a aucun autre outil : ni
// commande, ni fichier, ni web.
//
// Rien n'est facturé à l'usage : seul le jeton de l'abonnement (claude setup-token) est
// transmis. Une clé API présente sur le serveur est ignorée, volontairement.
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const CONNECTEUR = fileURLToPath(new URL('../../mcp/index.js', import.meta.url));
const ATTENTE_MAX_MS = 5 * 60 * 1000;
const OUTILS = ['saison', 'match', 'theme'].map((nom) => `mcp__tempo__${nom}`);

const PANNES = [
  [/limit/i, 'la limite de votre abonnement Claude est atteinte, réessayez plus tard'],
  [/auth|token|login|logged|credential|\b40[13]\b/i, 'Claude refuse l\'accès, refaites « claude setup-token » et mettez le nouveau jeton sur le serveur'],
];
const expliquer = (detail) => PANNES.find(([motif]) => motif.test(detail))?.[1] ?? `Claude n'a pas pu répondre (${detail.slice(0, 200) || 'raison inconnue'})`;

// `jeton` : CLAUDE_CODE_OAUTH_TOKEN. `adresse` : celle de Tempo, vue du serveur lui-même, et
// `jetonTempo` de quoi y entrer.
// `commande` et `variables` : pour les tests.
export function creerClaude({ jeton, adresse, jetonTempo = '', modele = 'sonnet', commande = 'claude', variables = {} }) {
  const connecteur = { mcpServers: { tempo: { command: process.execPath, args: [CONNECTEUR], env: { TEMPO_ADRESSE: adresse, TEMPO_JETON: jetonTempo, TEMPO_LECTURE_SEULE: '1' } } } };
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME ?? tmpdir(),
    CLAUDE_CODE_OAUTH_TOKEN: jeton,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    CLAUDE_CODE_MAX_RETRIES: '2', // limite atteinte : le dire vite plutôt qu'insister
    ...variables,
  };

  // Renvoie l'objet JSON décrit par `format`.
  function demander({ consignes, texte, format, signal }) {
    const options = [
      '-p', '--model', modele, '--output-format', 'json', '--json-schema', JSON.stringify(format), '--system-prompt', consignes,
      '--tools', '', '--allowedTools', OUTILS.join(','), '--strict-mcp-config', '--mcp-config', JSON.stringify(connecteur),
      '--setting-sources', '', '--permission-prompts', 'none', '--disable-slash-commands', '--no-session-persistence',
    ];
    const limite = AbortSignal.timeout(ATTENTE_MAX_MS);
    return new Promise((resoudre, rejeter) => {
      const claude = spawn(commande, options, { env, cwd: tmpdir(), signal: signal ? AbortSignal.any([signal, limite]) : limite });
      claude.stdout.setEncoding('utf8');
      claude.stderr.setEncoding('utf8');
      let sortie = '';
      let erreurs = '';
      claude.stdout.on('data', (d) => { sortie += d; });
      claude.stderr.on('data', (d) => { erreurs += d; });
      claude.on('error', (e) => rejeter(new Error(limite.aborted ? 'Claude a mis trop de temps à répondre'
        : e.code === 'ENOENT' ? 'Claude Code n\'est pas installé sur le serveur' : e.message)));
      claude.on('close', () => {
        let recu = null;
        try { recu = JSON.parse(sortie); } catch { /* sortie vide ou en texte : expliquée plus bas */ }
        if (recu && !recu.is_error && recu.structured_output) resoudre(recu.structured_output);
        else rejeter(new Error(expliquer(String(recu?.result ?? (sortie.trim() || erreurs.trim())))));
      });
      claude.stdin.on('error', () => {}); // processus déjà fini : la raison vient de « close »
      claude.stdin.end(texte);
    });
  }

  return { modele, demander };
}
