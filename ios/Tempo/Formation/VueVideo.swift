import SwiftUI
import TempoKit
import WebKit

/// Action filmée. La lecture s'arrête d'elle-même quand la question se pose ; la réponse donnée
/// (`expliquer`), elle continue avec l'explication de l'arbitre.
struct VueVideo: View {
    let question: Question
    let expliquer: Bool
    let recevoir: (LecteurVideo.Message) -> Void

    @State private var prete = false
    /// Augmente à chaque demande de revoir l'action.
    @State private var relectures = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            LecteurYouTube(question: question, expliquer: expliquer, relectures: relectures) { message in
                if message == .pret { prete = true }
                recevoir(message)
            }
            .aspectRatio(16 / 9, contentMode: .fit)
            .background(.black)
            .clipShape(RoundedRectangle(cornerRadius: 10))
            Button("Revoir l'action") { relectures += 1 }.disabled(!prete)
        }
    }
}

private struct LecteurYouTube: UIViewRepresentable {
    let question: Question
    let expliquer: Bool
    let relectures: Int
    let recevoir: (LecteurVideo.Message) -> Void

    @MainActor
    final class Relais: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
        var recevoir: (LecteurVideo.Message) -> Void
        var expliquer = false
        var relectures = 0

        init(recevoir: @escaping (LecteurVideo.Message) -> Void) { self.recevoir = recevoir }

        func userContentController(_ controleur: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let texte = message.body as? String, let m = LecteurVideo.Message(rawValue: texte) else { return }
            recevoir(m)
        }

        func webView(_ vue: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError erreur: any Error) { recevoir(.panne) }

        /// Un lien du lecteur (logo, titre) s'ouvre dans YouTube ou Safari, pas dans la question.
        func webView(_ vue: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
            return nil
        }
    }

    func makeCoordinator() -> Relais { Relais(recevoir: recevoir) }

    func makeUIView(context: Context) -> WKWebView {
        let reglages = WKWebViewConfiguration()
        reglages.allowsInlineMediaPlayback = true
        reglages.mediaTypesRequiringUserActionForPlayback = []
        reglages.userContentController.add(context.coordinator, name: LecteurVideo.canal)
        let vue = WKWebView(frame: .zero, configuration: reglages)
        vue.isOpaque = false
        vue.backgroundColor = .black
        vue.scrollView.isScrollEnabled = false
        vue.navigationDelegate = context.coordinator
        vue.uiDelegate = context.coordinator
        if let origine = LecteurVideo.origine(appli: Bundle.main.bundleIdentifier ?? "tempo.app"), let page = LecteurVideo.page(question, origine: origine) {
            vue.loadHTMLString(page, baseURL: origine)
        } else {
            let relais = context.coordinator
            Task { relais.recevoir(.panne) }
        }
        return vue
    }

    func updateUIView(_ vue: WKWebView, context: Context) {
        let relais = context.coordinator
        relais.recevoir = recevoir
        if expliquer, !relais.expliquer {
            relais.expliquer = true
            vue.evaluateJavaScript("expliquer()")
        }
        if relectures != relais.relectures {
            relais.relectures = relectures
            vue.evaluateJavaScript("revoir(\(expliquer))")
        }
    }

    /// Le canal garde le relais en vie : il est rendu avec l'écran, et la lecture s'arrête.
    static func dismantleUIView(_ vue: WKWebView, coordinator: Relais) {
        vue.configuration.userContentController.removeScriptMessageHandler(forName: LecteurVideo.canal)
        vue.loadHTMLString("", baseURL: nil)
    }
}
