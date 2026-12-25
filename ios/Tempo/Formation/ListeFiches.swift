import SwiftUI
import TempoKit

/// Fiches rangées par groupe, ou trouvées par la recherche.
struct ListeFiches: View {
    let fiches: [Fiche]
    var demande = ""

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
