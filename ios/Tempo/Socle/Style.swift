import SwiftUI
import TempoKit

/// Couleurs du web (`web/src/styles.css`) : fond sombre, orange pour ce qui se touche.
extension Color {
    static let fond = Color(hexa: "#161618")
    static let fondClair = Color(hexa: "#222225")
    static let fondBouton = Color(hexa: "#3B3B40")
    static let trait = Color(hexa: "#2C2C30")
    static let texteDoux = Color(hexa: "#DCDCE0")
    static let gris = Color(hexa: "#A3A3A8")
    static let orangeTempo = Color(hexa: "#FFAA00")
    static let jauneLogo = Color(hexa: "#F7C600")
    static let rougeTempo = Color(hexa: "#FF7B72")
    static let jauneTempo = Color(hexa: "#F2C94C")
    static let vertTempo = Color(hexa: "#4CC77A")

    /// « #RRVVBB »
    init(hexa: String) {
        let n = UInt32(hexa.dropFirst(), radix: 16) ?? 0
        self.init(.sRGB, red: Double(n >> 16 & 0xFF) / 255, green: Double(n >> 8 & 0xFF) / 255, blue: Double(n & 0xFF) / 255, opacity: 1)
    }

    static func equipe(_ couleur: Int) -> Color { Color(hexa: Regles.palette[sur: couleur] ?? "#828282") }
    /// Éclaircie pour écrire un nom sur le fond sombre.
    static func texteEquipe(_ couleur: Int) -> Color { Color(hexa: Regles.paletteTexte[sur: couleur] ?? "#A3A3A8") }

    static func carton(_ carton: Carton) -> Color {
        switch carton {
        case .jaune: return Color(hexa: "#F2C94C")
        case .rouge: return Color(hexa: "#EB5757")
        case .blanc: return .white
        }
    }

    static func niveau(_ niveau: Niveau?) -> Color {
        switch niveau {
        case .manquement: return .rougeTempo
        case .aAmeliorer: return .jauneTempo
        case .pointFort: return .vertTempo
        case .acquis, nil: return .white
        }
    }
}

extension View {
    /// Liste sur le fond de Tempo.
    func listeTempo() -> some View {
        listStyle(.plain)
            .scrollContentBackground(.hidden)
            .background(Color.fond)
            .scrollDismissesKeyboard(.interactively)
    }

    /// Formulaire sur le fond de Tempo.
    func formulaireTempo() -> some View {
        scrollContentBackground(.hidden)
            .background(Color.fond)
            .scrollDismissesKeyboard(.interactively)
    }

    /// Ligne d'une liste, sur le fond de la page.
    func ligne(separateur: Bool = true) -> some View {
        listRowBackground(Color.fond)
            .listRowSeparator(separateur ? .automatic : .hidden)
            .listRowSeparatorTint(.trait)
    }

    /// Geste principal d'une page : orange plein, texte noir.
    func boutonPrincipal() -> some View { buttonStyle(StylePrincipal()) }

    /// Charge à l'ouverture de l'écran, puis à chaque retour dans l'appli.
    func tenirAJour(_ charger: @escaping @MainActor () async -> Void) -> some View { modifier(TenirAJour(charger: charger)) }

    /// Titre de barre sobre, sur le fond de la page.
    func titre(_ texte: String) -> some View {
        navigationTitle(texte)
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(Color.fond, for: .navigationBar)
    }
}

private struct StylePrincipal: ButtonStyle {
    @Environment(\.isEnabled) private var actif

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .fontWeight(.semibold)
            .foregroundStyle(.black)
            .padding(.horizontal, 16)
            .frame(maxWidth: .infinity, minHeight: 50)
            .background(Color.orangeTempo, in: RoundedRectangle(cornerRadius: 10))
            .opacity(!actif ? 0.5 : configuration.isPressed ? 0.7 : 1)
            .contentShape(Rectangle())
    }
}

private struct TenirAJour: ViewModifier {
    @Environment(\.scenePhase) private var phase
    let charger: @MainActor () async -> Void

    func body(content: Content) -> some View {
        content.task(id: phase == .active) {
            if phase == .active { await charger() }
        }
    }
}
