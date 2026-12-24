import SwiftUI
import TempoKit

/// Liste des matchs : à venir, puis terminés du plus récent au plus ancien.
struct ListeMatchs: View {
    @Environment(Tempo.self) private var tempo
    @State private var filtre = Filtre.tous
    @State private var nouveau = false
    @State private var pages: [Page] = []

    private enum Filtre: String, CaseIterable { case tous = "Tous", aVenir = "À venir", termines = "Terminés" }

    private var matchs: [MatchDeListe] { tempo.matchs.valeur ?? [] }

    var body: some View {
        NavigationStack(path: $pages) {
            List {
                Picker("Matchs affichés", selection: $filtre) {
                    ForEach(Filtre.allCases, id: \.self) { Text($0.rawValue) }
                }
                .pickerStyle(.segmented)
                .ligne(separateur: false)
                BandeauDemo()
                Fraicheur(donnee: tempo.matchs)
                if tempo.matchs.valeur == nil {
                    if tempo.matchs.erreur == nil { Attente() }
                } else {
                    if filtre != .termines { section("À venir", matchs.aVenir) }
                    if filtre != .aVenir { section("Terminés", matchs.termines) }
                    if vide { Vide(texte: "Aucun match ici.") }
                }
            }
            .listeTempo()
            .titre("Matchs")
            .toolbar {
                ToolbarItem(placement: .primaryAction) {
                    Button { nouveau = true } label: { Label("Ajouter un match", systemImage: "plus") }
                }
            }
            .refreshable { await tempo.relireLesMatchs() }
            .tenirAJour { await tempo.matchs.relire(tempo.api) }
            .navigationDestination(for: Page.self) { $0.vue }
            .sheet(isPresented: $nouveau) { FormulaireMatch { pages = [.match($0, volet: nil)] } }
        }
    }

    private var vide: Bool {
        switch filtre {
        case .tous: return matchs.isEmpty
        case .aVenir: return matchs.aVenir.isEmpty
        case .termines: return matchs.termines.isEmpty
        }
    }

    @ViewBuilder private func section(_ titre: String, _ liste: [MatchDeListe]) -> some View {
        if !liste.isEmpty {
            Section {
                ForEach(liste) { m in
                    // un débrief à faire ou à valider s'ouvre directement
                    NavigationLink(value: Page.match(m.id, volet: m.debrief?.rappel == nil ? nil : .debrief)) { LigneMatch(m: m) }.ligne()
                }
            } header: { Titre(titre) }
        }
    }
}

private struct LigneMatch: View {
    let m: MatchDeListe

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            equipe(0)
            equipe(1)
            details.font(.subheadline)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(lecture)
    }

    private func equipe(_ n: Int) -> some View {
        HStack(alignment: .firstTextBaseline) {
            NomEquipe(nom: m.match.nom(n), couleur: m.match.couleur(n))
            Spacer(minLength: 8)
            if let buts = m.score?[sur: n] { Text(String(buts)).monospacedDigit() }
        }
        .fontWeight(.semibold)
    }

    private var details: Text {
        let texte = Text(m.details).foregroundStyle(Color.gris)
        guard let rappel = m.debrief?.rappel else { return texte }
        return texte + Text(", ").foregroundStyle(Color.gris) + Text(rappel).foregroundStyle(Color.jauneTempo)
    }

    private var lecture: String {
        let score = m.score.flatMap { $0.count == 2 ? "score \($0[0]) à \($0[1])" : nil }
        return ["\(m.match.domicile) contre \(m.match.exterieur)", score, m.details, m.debrief?.rappel].compactMap { $0 }.joined(separator: ", ")
    }
}

/// Nom d'une équipe, précédé de sa couleur.
private struct NomEquipe: View {
    let nom: String
    let couleur: Int

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Rectangle().fill(Color.equipe(couleur)).frame(width: 11, height: 11).accessibilityHidden(true)
            Text(nom)
        }
    }
}
