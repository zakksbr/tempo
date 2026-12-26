import SwiftUI
import TempoKit

/// Fiches rangées par groupe.
struct ListeFiches: View {
    let fiches: [Fiche]

    var body: some View {
        if fiches.isEmpty { Vide(texte: "Rien ici pour l'instant.") }
        ForEach(GroupeFiches.ranger(fiches)) { g in
            Section {
                ForEach(g.fiches) { f in NavigationLink(value: Page.fiche(f.id)) { Text(f.titre) }.ligne() }
            } header: { Titre(g.nom) }
        }
    }
}
