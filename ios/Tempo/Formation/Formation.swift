import SwiftUI
import TempoKit

/// Les fautes à juger, les lois du jeu et leur recherche, le quiz, les placements, les phrases prêtes.
struct Formation: View {
    @Environment(Tempo.self) private var tempo
    @State private var partie = Partie.fautes
    @State private var pages: [Page] = []
    @State private var demande = ""

    enum Partie: String, CaseIterable {
        case fautes = "Fautes", lois = "Lois", quiz = "Quiz", placements = "Placements", phrases = "Phrases"

        var rubrique: Rubrique? {
            switch self {
            case .lois: return .loi
            case .fautes, .quiz: return nil
            case .placements: return .placement
            case .phrases: return .phrase
            }
        }

        /// Exemple de recherche, nil si la partie se lit sans chercher.
        var invite: String? {
            switch self {
            case .lois: return "Main, blessé, carton blanc"
            case .phrases: return "Banc, main, capitaine"
            case .fautes, .quiz, .placements: return nil
            }
        }
    }

    var body: some View {
        NavigationStack(path: $pages) {
            Group {
                if let rubrique = partie.rubrique {
                    if let invite = partie.invite {
                        fiches(rubrique).searchable(text: $demande, placement: .navigationBarDrawer(displayMode: .always), prompt: invite)
                    } else {
                        fiches(rubrique)
                    }
                } else if partie == .fautes {
                    PageFautes(choix: choix)
                } else {
                    PageQuiz(choix: choix)
                }
            }
            .titre("Formation")
            .navigationDestination(for: Page.self) { $0.vue }
            .onChange(of: partie) { demande = "" }
        }
    }

    private var choix: ChoixPartie { ChoixPartie(partie: $partie) }

    private func fiches(_ rubrique: Rubrique) -> some View {
        List {
            choix
            BandeauDemo()
            Fraicheur(donnee: tempo.fiches)
            if let toutes = tempo.fiches.valeur {
                ListeFiches(fiches: toutes.filter { $0.rubrique == rubrique }, demande: demande)
            } else if tempo.fiches.erreur == nil {
                Attente()
            }
        }
        .listeTempo()
        .refreshable { await tempo.fiches.relire(tempo.api) }
        .tenirAJour { await tempo.fiches.relire(tempo.api) }
    }
}

/// Choix de la partie, en tête de chaque liste. Le contrôle d'iOS donne la même largeur à chaque
/// segment : à cinq, « Placements » serait coupé.
struct ChoixPartie: View {
    @Binding var partie: Formation.Partie

    var body: some View {
        HStack(spacing: 0) {
            ForEach(Formation.Partie.allCases, id: \.self) { p in
                if p != Formation.Partie.allCases.first { Spacer(minLength: 0) }
                Button { partie = p } label: {
                    Text(p.rawValue)
                        .font(.subheadline.weight(.semibold))
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                        .foregroundStyle(p == partie ? .white : Color.gris)
                        .padding(.horizontal, 8)
                        .frame(minHeight: 36)
                        .background(p == partie ? Color.fondBouton : .clear, in: RoundedRectangle(cornerRadius: 7))
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(p == partie ? .isSelected : [])
            }
        }
        .padding(2)
        .background(Color.fondClair, in: RoundedRectangle(cornerRadius: 9))
        .ligne(separateur: false)
    }
}
