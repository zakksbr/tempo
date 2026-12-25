import SwiftUI
import TempoKit
import WebKit

/// Une fiche : son schéma, son texte, et de quoi le corriger. Un échauffement ou une séance se suit pas à pas.
struct PageFiche: View {
    @Environment(Tempo.self) private var tempo
    let id: Int
    @State private var correction: Fiche?
    @State private var enCours: Programme?

    private var fiche: Fiche? { tempo.fiches.valeur?.first { $0.id == id } }

    var body: some View {
        ScrollView {
            if let fiche {
                VStack(alignment: .leading, spacing: 16) {
                    Text(fiche.titre).font(.title2.bold()).accessibilityAddTraits(.isHeader)
                    if fiche.avecSchema { VueSchema(fiche: fiche) }
                    if let programme = Programme(fiche.texte) { Button("Commencer, \(programme.minutes) min") { enCours = programme }.boutonPrincipal() }
                    TexteDeFiche(texte: fiche.texte, phrases: fiche.rubrique == .phrase)
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                Text("Cette fiche n'existe plus.").foregroundStyle(Color.gris).padding(16)
            }
        }
        .background(Color.fond)
        .titre(fiche?.groupe ?? "Fiche")
        .toolbar {
            ToolbarItem(placement: .primaryAction) { Button("Modifier") { correction = fiche }.disabled(fiche == nil) }
        }
        .sheet(item: $correction) { FeuilleFiche(fiche: $0) }
        .fullScreenCover(item: $enCours) { PageSeance(programme: $0) }
    }
}

/// Correction du texte d'une fiche, en Markdown.
struct FeuilleFiche: View {
    @Environment(Tempo.self) private var tempo
    let fiche: Fiche

    var body: some View {
        FeuilleTexte(titre: fiche.titre, texte: fiche.texte, maximum: 20000, enregistrer: { texte in
            try await tempo.api.corriger(fiche: fiche.id, texte)
            await tempo.fiches.relire(tempo.api)
        })
    }
}

/// Schéma d'une fiche. Le toucher l'ouvre en grand, où il s'agrandit avec deux doigts.
private struct VueSchema: View {
    @Environment(Tempo.self) private var tempo
    let fiche: Fiche
    @State private var svg: Data?
    @State private var erreur: String?
    @State private var enGrand = false

    var body: some View {
        ZStack {
            if let svg {
                Button { enGrand = true } label: {
                    PageSvg(svg: svg, agrandissable: false)
                        .aspectRatio(Schema.proportion(svg), contentMode: .fit)
                        .clipShape(RoundedRectangle(cornerRadius: 10))
                        .allowsHitTesting(false)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(.isImage)
                .accessibilityLabel("Schéma, \(fiche.titre)")
                .accessibilityHint("Ouvre le schéma en grand")
                .fullScreenCover(isPresented: $enGrand) { SchemaEnGrand(titre: fiche.titre, svg: svg) }
            } else if let erreur {
                Text("Schéma pas encore reçu : \(erreur).").font(.subheadline).foregroundStyle(Color.jauneTempo)
            } else {
                ProgressView().frame(maxWidth: .infinity).padding(.vertical, 40)
            }
        }
        .task(id: fiche.id) {
            svg = await tempo.api.schemaGarde(fiche.id)
            do {
                let recu = try await tempo.api.schema(fiche.id)
                if recu != svg { svg = recu }
            } catch where !error.estAnnulation {
                erreur = error.phrase
            } catch {}
        }
    }
}

private struct SchemaEnGrand: View {
    @Environment(\.dismiss) private var fermer
    let titre: String
    let svg: Data

    var body: some View {
        NavigationStack {
            PageSvg(svg: svg, agrandissable: true)
                .background(Color.fond)
                .titre(titre)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Fermer") { fermer() } } }
        }
    }
}

private struct PageSvg: UIViewRepresentable {
    let svg: Data
    let agrandissable: Bool

    final class Affiche { var svg: Data? }
    func makeCoordinator() -> Affiche { Affiche() }

    func makeUIView(context: Context) -> WKWebView {
        let reglages = WKWebViewConfiguration()
        reglages.defaultWebpagePreferences.allowsContentJavaScript = false
        reglages.websiteDataStore = .nonPersistent()
        let vue = WKWebView(frame: .zero, configuration: reglages)
        vue.isOpaque = false
        vue.backgroundColor = .clear
        vue.scrollView.backgroundColor = .clear
        vue.scrollView.isScrollEnabled = agrandissable
        return vue
    }

    func updateUIView(_ vue: WKWebView, context: Context) {
        guard context.coordinator.svg != svg else { return }
        context.coordinator.svg = svg
        vue.loadHTMLString(Schema.page(svg), baseURL: nil)
    }
}
