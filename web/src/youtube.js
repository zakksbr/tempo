// Lecteur YouTube : chargement de son API, une seule fois, à la première vidéo ouverte.
// https://developers.google.com/youtube/iframe_api_reference
const ADRESSE = 'https://www.youtube.com/iframe_api';
const ATTENTE_MS = 10_000;

let chargement = null;

export function chargerYouTube() {
  chargement ??= new Promise((ok, echec) => {
    const abandonner = () => { chargement = null; echec(new Error('YouTube ne répond pas')); };
    const minuterie = setTimeout(abandonner, ATTENTE_MS);
    window.onYouTubeIframeAPIReady = () => { clearTimeout(minuterie); ok(window.YT); };
    const script = document.createElement('script');
    script.src = ADRESSE;
    script.onerror = () => { clearTimeout(minuterie); script.remove(); abandonner(); };
    document.head.append(script);
  });
  return chargement;
}
