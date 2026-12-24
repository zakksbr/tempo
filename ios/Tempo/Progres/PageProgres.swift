import SwiftUI
import TempoKit

/// Dernières notes d'un critère et leurs raisons.
struct FeuilleHistorique: View {
    @Environment(\.dismiss) private var fermer
    @Environment(Tempo.self) private var tempo
    let critere: Critere
    /// Faux depuis la page du thème, déjà ouverte.
    let versTheme: Bool

    @State private var tout = false
    private static let nombre = 3

    var body: some View {
        let notes = (tempo.suivi.valeur ?? Suivi()).historique(critere: critere.cle, matchs: tempo.matchs.valeur ?? [])
        NavigationStack {
            List {
                Text(critere.nom).font(.title3.bold()).accessibilityAddTraits(.isHeader).ligne(separateur: false)
                if notes.isEmpty { Vide(texte: "Se note dans le débrief d'un match.") }
                ForEach(tout ? notes : Array(notes.prefix(Self.nombre))) { n in
                    NavigationLink(value: Page.match(n.match.id, volet: .debrief)) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(n.note.niveau.nom).fontWeight(.semibold).foregroundStyle(Color.niveau(n.note.niveau))
                            if !n.note.raison.isEmpty { Text(n.note.raison).foregroundStyle(Color.texteDoux) }
                            Text("\(n.match.quand?.court ?? n.match.date), \(n.match.affiche)\(n.note.auteur == .observateur ? ", noté par votre observateur" : "")")
                                .font(.subheadline)
                                .foregroundStyle(Color.gris)
                        }
                    }
                    .accessibilityHint("Ouvre le débrief du match")
                    .ligne()
                }
                if !tout, notes.count > Self.nombre { Button("Voir les \(notes.count) matchs") { tout = true }.ligne(separateur: false) }
                if versTheme { NavigationLink("Conseils et exercices", value: Page.theme(critere.theme)).ligne() }
            }
            .listeTempo()
            .titre("Grille JAD")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { fermer() } } }
            .navigationDestination(for: Page.self) { $0.vue }
        }
        .presentationBackground(Color.fond)
    }
}
