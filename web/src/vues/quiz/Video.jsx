// Action filmée. La lecture s'arrête d'elle-même à `arret`, quand la question se pose. Une fois la
// réponse donnée (`expliquer`), elle continue avec l'explication de l'arbitre.
import { useEffect, useRef, useState } from 'react';
import { chargerYouTube } from '../../youtube.js';

const RELEVE_MS = 100;

export default function Video({ video, debut, arret, expliquer, onArret, onPanne }) {
  const cadre = useRef(null);
  const lecteur = useRef(null);
  const libre = useRef(false); // vrai : la vidéo peut dépasser `arret`
  const [pret, setPret] = useState(false);

  useEffect(() => {
    let releve = null;
    let parti = false;
    const surveiller = ({ data }) => {
      clearInterval(releve);
      if (data !== window.YT.PlayerState.PLAYING) return;
      releve = setInterval(() => {
        if (libre.current || lecteur.current.getCurrentTime() < arret) return;
        clearInterval(releve);
        lecteur.current.pauseVideo();
        onArret();
      }, RELEVE_MS);
    };
    chargerYouTube().then((YT) => {
      if (parti) return;
      const place = document.createElement('div'); // remplacé par l'iframe : React n'y touche pas
      cadre.current.append(place);
      lecteur.current = new YT.Player(place, {
        host: 'https://www.youtube-nocookie.com',
        videoId: video,
        width: '100%',
        height: '100%',
        playerVars: { start: debut, controls: 0, fs: 0, disablekb: 1, playsinline: 1, rel: 0, hl: 'fr' },
        events: { onReady: () => setPret(true), onStateChange: surveiller, onError: onPanne },
      });
    }).catch(() => { if (!parti) onPanne(); });
    return () => {
      parti = true;
      clearInterval(releve);
      lecteur.current?.destroy?.();
    };
  }, []); // une vidéo par question : le composant est recréé à la suivante

  useEffect(() => {
    if (!expliquer || !pret) return;
    libre.current = true;
    lecteur.current.playVideo();
  }, [expliquer, pret]);

  function revoir() {
    libre.current = expliquer;
    lecteur.current.seekTo(debut, true);
    lecteur.current.playVideo();
  }

  return (
    <div className="video">
      <div ref={cadre} className="cadre-video" />
      <button type="button" className="action" disabled={!pret} onClick={revoir}>Revoir l'action</button>
    </div>
  );
}
