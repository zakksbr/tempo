import SwiftUI
import TempoKit

/// À qui confier le travail : un bouton par rédacteur branché.
struct ChoixRedacteur: View {
    let titre: String
    let branches: Branches
    /// Geste attendu sur cette page : le premier bouton est mis en avant.
    var principal = false
    var possible = true
    let choisir: (Redacteur) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(titre).fontWeight(.semibold)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) { boutons }
                VStack(spacing: 10) { boutons }
            }
        }
        .disabled(!possible)
        .ligne(separateur: false)
    }

    private var boutons: some View {
        ForEach(Array(branches.possibles.enumerated()), id: \.element) { i, r in
            if principal, i == 0 {
                Button { choisir(r) } label: { Text(r.nom) }.boutonPrincipal()
            } else {
                Button { choisir(r) } label: { Text(r.nom).fontWeight(.semibold).frame(maxWidth: .infinity) }
                    .buttonStyle(.bordered)
                    .controlSize(.large)
            }
        }
    }
}

/// Réponse en cours : qui écrit, depuis quand. L'appli peut se fermer, la réponse sera là au retour.
struct AttenteReponse<R: Reponse>: View {
    let reponse: R
    let arreter: () -> Void

    var body: some View {
        HStack(spacing: 14) {
            ProgressView().accessibilityHidden(true)
            TimelineView(.periodic(from: .now, by: 1)) { contexte in
                Text(reponse.phraseAttente(maintenant: contexte.date)).font(.subheadline).foregroundStyle(Color.gris).monospacedDigit()
            }
            Spacer(minLength: 0)
            Button("Arrêter", action: arreter).buttonStyle(.borderless)
        }
        .ligne(separateur: false)
    }
}
