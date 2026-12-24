import Foundation

/// Schéma SVG d'une fiche, affiché comme une image : un script glissé dedans ne s'exécute pas.
public enum Schema {
    /// Largeur sur hauteur, d'après le `viewBox`, sinon les dimensions du SVG.
    public static func proportion(_ svg: Data) -> Double {
        let debut = String(decoding: svg.prefix(2000), as: UTF8.self)
        guard let balise = debut.range(of: "<svg") else { return 4 / 3 }
        let entete = debut[balise.upperBound...].prefix { $0 != ">" }
        func attribut(_ nom: String) -> [Double] {
            guard let r = entete.range(of: " \(nom)=\"") else { return [] }
            return entete[r.upperBound...].prefix { $0 != "\"" }.split { $0 == " " || $0 == "," }.compactMap { Double($0) }
        }
        let boite = attribut("viewBox")
        if boite.count == 4, boite[2] > 0, boite[3] > 0 { return boite[2] / boite[3] }
        if let l = attribut("width").first, let h = attribut("height").first, l > 0, h > 0 { return l / h }
        return 4 / 3
    }

    public static func page(_ svg: Data) -> String {
        """
        <!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=6">
        <style>html,body{margin:0;background:transparent}img{display:block;width:100%}</style></head>
        <body><img alt="" src="data:image/svg+xml;base64,\(svg.base64EncodedString())"></body></html>
        """
    }
}

/// Lecteur YouTube d'une question filmée, comme `web/src/vues/quiz/Video.jsx`. La lecture s'arrête
/// à `arret`, quand la question se pose ; `expliquer()` la laisse continuer, `revoir()` la reprend au début.
public enum LecteurVideo {
    /// Message envoyé par la page.
    public enum Message: String, Sendable { case pret, arret, panne }

    /// Nom du canal, côté page : `window.webkit.messageHandlers.tempo`.
    public static let canal = "tempo"

    /// YouTube refuse un lecteur sans origine (erreur 153). Dans une appli, l'adresse attendue est
    /// `https://` suivi de l'identifiant de l'appli, en minuscules.
    /// https://developers.google.com/youtube/terms/required-minimum-functionality
    public static func origine(appli: String) -> URL? { URL(string: "https://\(appli.lowercased())") }

    /// Nil si le numéro de la vidéo n'en est pas un.
    public static func page(_ q: Question, origine: URL) -> String? {
        let permis = q.video.unicodeScalars.allSatisfy { ("a"..."z").contains($0) || ("A"..."Z").contains($0) || ("0"..."9").contains($0) || $0 == "-" || $0 == "_" }
        guard q.video.count == 11, permis else { return nil }
        return """
        <!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="referrer" content="strict-origin-when-cross-origin">
        <style>html,body{margin:0;height:100%;background:#000;overflow:hidden}#lecteur{position:absolute;inset:0;width:100%;height:100%;border:0}</style>
        </head><body><div id="lecteur"></div><script>
        const debut = \(q.debut), arret = \(q.arret);
        const dire = (m) => window.webkit.messageHandlers.\(canal).postMessage(m);
        let lecteur = null, pret = false, libre = false, releve = null;
        const attente = setTimeout(() => dire('panne'), 15000);
        function surveiller({ data }) {
          clearInterval(releve);
          if (data !== YT.PlayerState.PLAYING) return;
          releve = setInterval(() => {
            if (libre || lecteur.getCurrentTime() < arret) return;
            clearInterval(releve);
            lecteur.pauseVideo();
            dire('arret');
          }, 100);
        }
        function onYouTubeIframeAPIReady() {
          lecteur = new YT.Player('lecteur', {
            host: 'https://www.youtube-nocookie.com', videoId: '\(q.video)', width: '100%', height: '100%',
            playerVars: { start: Math.floor(debut), controls: 0, fs: 0, disablekb: 1, playsinline: 1, rel: 0, hl: 'fr', origin: '\(origine.absoluteString)', widget_referrer: '\(origine.absoluteString)' },
            events: { onReady: () => { clearTimeout(attente); pret = true; dire('pret'); }, onStateChange: surveiller, onError: () => { clearTimeout(attente); dire('panne'); } },
          });
        }
        function expliquer() { libre = true; if (pret) lecteur.playVideo(); }
        function revoir(suite) { libre = suite; if (pret) { lecteur.seekTo(debut, true); lecteur.playVideo(); } }
        </script><script src="https://www.youtube.com/iframe_api" onerror="clearTimeout(attente); dire('panne')"></script></body></html>
        """
    }
}
