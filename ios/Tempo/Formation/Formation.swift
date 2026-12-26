import SwiftUI
import TempoKit

/// Les cartes de révision, les fautes à juger, les lois du jeu, le quiz, les placements, les phrases
/// prêtes, et une recherche dans le tout.
struct Formation: View {
    @Environment(Tempo.self) private var tempo
    @State private var partie = Partie.cartes
    @State private var pages: [Page] = []
    @State private var saisie = ""

    enum Partie: String, CaseIterable {
        case cartes = "Cartes", fautes = "Fautes", lois = "Lois", quiz = "Quiz", placements = "Placements", phrases = "Phrases"
    }

    private var demande: String { saisie.trimmingCharacters(in: .whitespaces) }

    var body: some View {
        NavigationStack(path: $pages) {
            ZStack { // un seul conteneur : le champ de recherche garde la saisie quand la page change
                if demande.count > 1 {
                    PageRecherche(demande: demande)
                } else {
                    switch partie {
                    case .cartes: PageCartes(choix: choix)
                    case .fautes: PageFautes(choix: choix)
                    case .quiz: PageQuiz(choix: choix)
                    case .lois: fiches(.loi)
                    case .placements: fiches(.placement)
                    case .phrases: fiches(.phrase)
                    }
                }
            }
            .searchable(text: $saisie, placement: .navigationBarDrawer(displayMode: .always), prompt: "Main, blessé, capitaine")
            .titre("Formation")
            .navigationDestination(for: Page.self) { $0.vue }
        }
    }

    private var choix: ChoixPartie { ChoixPartie(partie: $partie) }

    private func fiches(_ rubrique: Rubrique) -> some View {
        List {
            choix
            BandeauDemo()
            Fraicheur(donnee: tempo.fiches)
            if let toutes = tempo.fiches.valeur {
                ListeFiches(fiches: toutes.filter { $0.rubrique == rubrique })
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
/// segment : à six, « Placements » serait coupé.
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
                        .padding(.horizontal, 5)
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
