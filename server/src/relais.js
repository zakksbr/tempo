// Qui rédige : celui que l'arbitre choisit. Qwen prend le relais quand Claude n'est pas
// disponible (limite de l'abonnement, panne). Une demande à la fois : le serveur n'en supporterait pas deux.
import { lireJson } from './consignes.js';

// `claude` (agent.js) et `qwen` (redacteur.js) : null s'ils ne sont pas branchés.
export function creerRelais({ claude = null, qwen = null } = {}) {
  let file = Promise.resolve();

  // choix : 'claude' ou 'qwen'. pourClaude, pourQwen : { consignes, texte, format }. Sans pourQwen, Claude seul peut répondre.
  // onDebut('claude' | 'qwen') : celui qui commence à écrire.
  async function traiter({ choix, pourClaude, pourQwen, signal, onDebut }) {
    if (choix === 'claude') {
      onDebut('claude');
      try {
        return { recu: await claude.demander({ ...pourClaude, signal }), par: 'claude' };
      } catch (e) {
        if (signal.aborted || !qwen || !pourQwen) throw e;
        console.error('Claude :', e.message, '; Qwen prend le relais');
      }
    }
    onDebut('qwen');
    return { recu: lireJson(await qwen.demander({ ...pourQwen, signal })), par: 'qwen' };
  }

  function demander(demande) {
    const suite = file.then(() => {
      demande.signal.throwIfAborted();
      return traiter(demande);
    });
    file = suite.catch(() => {});
    return suite;
  }

  // Choix demandé, ou celui par défaut -> 'claude', 'qwen', ou null si personne ne peut répondre.
  // `qwenPeut` : faux pour une demande que seul Claude sait traiter.
  function choisir(demande, qwenPeut = true) {
    const possibles = [claude && 'claude', qwen && qwenPeut && 'qwen'].filter(Boolean);
    return demande == null ? possibles[0] ?? null : possibles.find((p) => p === demande) ?? null;
  }

  return { claude: claude !== null, qwen: qwen !== null, choisir, demander };
}
