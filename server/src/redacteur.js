// Client d'Ollama (modèle Qwen du serveur maison), qui remplace Claude quand il n'est pas disponible.
// Réponse lue au fil de l'eau : sans carte graphique, un texte prend plusieurs minutes.
const ATTENTE_MAX_MS = 15 * 60 * 1000;
// Même taille de contexte que le réglage par défaut d'Ollama : le modèle n'est pas rechargé
// quand une autre appli vient de s'en servir.
const REGLAGES = { temperature: 0.2, num_ctx: 8192, num_predict: 1500 };

async function* lignesJson(corps) {
  const decodeur = new TextDecoder();
  let reste = '';
  for await (const morceau of corps) {
    reste += decodeur.decode(morceau, { stream: true });
    const lignes = reste.split('\n');
    reste = lignes.pop();
    for (const l of lignes) if (l.trim()) yield JSON.parse(l);
  }
  if (reste.trim()) yield JSON.parse(reste);
}

export function creerRedacteur({ url, modele }) {
  // `format` : schéma JSON attendu, ou rien pour du texte.
  // /api/generate plutôt que /api/chat : avec Qwen 3.5 sans réflexion, plusieurs versions
  // d'Ollama ignorent `format` sur /api/chat (ollama/ollama#14645).
  async function demander({ consignes, texte, format, signal }) {
    const limite = AbortSignal.timeout(ATTENTE_MAX_MS);
    let reponse;
    try {
      reponse = await fetch(`${url.replace(/\/$/, '')}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: modele, system: consignes, prompt: texte, format, think: false, stream: true, keep_alive: '3m', options: REGLAGES }),
        signal: signal ? AbortSignal.any([signal, limite]) : limite,
      });
    } catch (e) {
      if (limite.aborted) throw new Error('Qwen a mis trop de temps à répondre');
      throw new Error('Ollama ne répond pas sur le serveur', { cause: e });
    }
    if (!reponse.ok) {
      const detail = (await reponse.json().catch(() => null))?.error;
      throw new Error(reponse.status === 404 ? `modèle ${modele} introuvable dans Ollama` : `Ollama : ${detail ?? `erreur ${reponse.status}`}`);
    }
    let sortie = '';
    for await (const bout of lignesJson(reponse.body)) {
      if (bout.error) throw new Error(`Ollama : ${bout.error}`);
      sortie += bout.response ?? '';
    }
    return sortie.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  }

  return { modele, demander };
}
