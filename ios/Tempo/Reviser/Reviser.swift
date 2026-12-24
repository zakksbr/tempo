import SwiftUI
import TempoKit

/// Les lois du jeu et leur recherche, le quiz, les placements, les phrases prêtes.
struct Reviser: View {
    @Environment(Tempo.self) private var tempo
    @State private var partie = Partie.lois
    @State private var pages: [Page] = []
    @State private var demande = ""

    enum Partie: String, CaseIterable {
        case lois = "Lois", quiz = "Quiz", placements = "Placements", phrases = "Phrases"

        var rubrique: Rubrique? {
            switch self {
            case .lois: return .loi
            case .quiz: return nil
            case .placements: return .placement
            case .phrases: return .phrase
            }
        }

        /// Exemple de recherche, nil si la partie se lit sans chercher.
        var invite: String? {
            switch self {
            case .lois: return "Main, blessé, carton blanc"
            case .phrases: return "Banc, main, capitaine"
            case .quiz, .placements: return nil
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
                } else {
                    PageQuiz(choix: choix)
                }
            }
            .titre("Réviser")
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

/// Choix de la partie, en tête de chaque liste.
struct ChoixPartie: View {
    @Binding var partie: Reviser.Partie

    var body: some View {
        Picker("Réviser", selection: $partie) {
            ForEach(Reviser.Partie.allCases, id: \.self) { Text($0.rawValue) }
        }
        .pickerStyle(.segmented)
        .ligne(separateur: false)
    }
}

/// Fiches rangées par groupe, ou trouvées par la recherche.
private struct ListeFiches: View {
    let fiches: [Fiche]
    let demande: String

    private var net: String { demande.trimmingCharacters(in: .whitespaces) }

    var body: some View {
        if fiches.isEmpty {
            Vide(texte: "Rien ici pour l'instant.")
        } else if net.count > 1 {
            let trouvees = Recherche.chercher(net, dans: fiches)
            if trouvees.isEmpty { Vide(texte: "Rien sur « \(net) ». Essayez un seul mot.") }
            ForEach(trouvees) { t in
                NavigationLink(value: Page.fiche(t.fiche.id)) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(t.fiche.titre)
                        ForEach(t.extraits, id: \.self) { extrait($0) }
                    }
                }
                .ligne()
            }
        } else {
            ForEach(GroupeFiches.ranger(fiches)) { g in
                Section {
                    ForEach(g.fiches) { f in NavigationLink(value: Page.fiche(f.id)) { Text(f.titre) }.ligne() }
                } header: { Titre(g.nom) }
            }
        }
    }

    /// Mots cherchés en jaune dans l'extrait.
    private func extrait(_ texte: String) -> some View {
        Recherche.reperer(net, dans: texte)
            .reduce(Text("")) { $0 + Text($1.texte).foregroundStyle($1.trouve ? Color.jauneTempo : Color.gris) }
            .font(.subheadline)
            .lineLimit(3)
    }
}
