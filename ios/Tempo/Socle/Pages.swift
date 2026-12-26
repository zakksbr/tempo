import SwiftUI
import TempoKit

extension Page {
    /// Même destination depuis tous les onglets.
    @MainActor @ViewBuilder var vue: some View {
        switch self {
        case .match(let id, let volet): PageMatch(id: id, voletDemande: volet)
        case .theme(let cle): PageTheme(cle: cle)
        case .fiche(let id): PageFiche(id: id)
        case .carte(let id): PageCarte(id: id)
        case .reglages: Reglages()
        }
    }
}

/// « Démo, données inventées » : rappel posé au-dessus de chaque liste principale.
struct BandeauDemo: View {
    @Environment(Tempo.self) private var tempo

    var body: some View {
        if tempo.demo {
            Text("Démo, données inventées.")
                .font(.subheadline)
                .foregroundStyle(Color.gris)
                .ligne(separateur: false)
        }
    }
}
