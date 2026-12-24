import SwiftUI
import TempoKit

/// Critères de la grille JAD rangés par niveau. Toucher une ligne ouvre son détail.
struct GrilleParNiveau: View {
    let criteres: [Critere]
    let niveaux: [String: Niveau]
    let ouvrir: (Critere) -> Void

    var body: some View {
        ForEach(GroupeCriteres.ranger(criteres, niveaux: niveaux)) { g in
            Text(g.titre)
                .fontWeight(.semibold)
                .foregroundStyle(Color.niveau(g.niveau))
                .accessibilityAddTraits(.isHeader)
                .padding(.top, 8)
                .ligne(separateur: false)
            ForEach(g.criteres) { c in
                Button { ouvrir(c) } label: {
                    HStack {
                        Text(c.nom).multilineTextAlignment(.leading)
                        Spacer(minLength: 8)
                        Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Color.gris).accessibilityHidden(true)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityValue(g.niveau?.nom ?? "pas encore noté")
                .ligne()
            }
        }
    }
}

/// Grille d'un match : la note de chaque critère, et ce qui la justifie.
struct GrilleMatch: View {
    let notes: [Note]
    let ouvrir: (Critere) -> Void

    @State private var tout = false

    var body: some View {
        let niveaux = Dictionary(notes.map { ($0.critere, $0.niveau) }, uniquingKeysWith: { _, b in b })
        let sansNote = Regles.criteres.filter { niveaux[$0.cle] == nil }.count
        Section {
            if notes.contains(where: { $0.auteur == .propose }) { explication("Remplie d'après vos notes. Touchez un critère pour le corriger.") }
            if notes.contains(where: { $0.auteur == .observateur }) { explication("Notes de votre observateur.") }
            GrilleParNiveau(criteres: tout ? Regles.criteres : Regles.criteres.filter { niveaux[$0.cle] != nil }, niveaux: niveaux, ouvrir: ouvrir)
            if !tout, sansNote > 0 {
                Button(notes.isEmpty ? "Remplir la grille à la main" : "Noter les autres critères (\(sansNote))") { tout = true }.ligne(separateur: false)
            }
        } header: {
            if !notes.isEmpty || tout { Titre("Grille JAD") }
        }
    }

    private func explication(_ texte: String) -> some View {
        Text(texte).font(.subheadline).foregroundStyle(Color.gris).ligne(separateur: false)
    }
}
