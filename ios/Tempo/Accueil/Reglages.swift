import SwiftUI
import TempoKit

/// Réglages : derniers échanges de la montre avec le serveur, et déconnexion.
struct Reglages: View {
    @Environment(Session.self) private var session
    @Environment(Tempo.self) private var tempo
    @State private var montre = Donnee(.montre)
    @State private var demande = false
    @State private var enCours = false

    var body: some View {
        List {
            Section {
                Fraicheur(donnee: montre)
                if let etat = montre.valeur { Lignes(lignes: etat.lignes()) } else if montre.erreur == nil { Attente() }
            } header: { Titre("Montre") }
            Section {
                Text("Sur l'iPhone, Tailscale actif et Garmin Connect ouvert. Sur la montre, Tempo puis Synchroniser.").foregroundStyle(Color.texteDoux).ligne(separateur: false)
                Text("Après un match, la timeline part seule dès l'enregistrement si le téléphone est joignable.").foregroundStyle(Color.texteDoux).ligne(separateur: false)
            } header: { Titre("Pour synchroniser") }
            Section {
                Button(tempo.demo ? "Quitter la démo" : "Se déconnecter", role: .destructive) { demande = true }
                    .foregroundStyle(Color.rougeTempo)
                    .disabled(enCours)
                    .ligne(separateur: false)
                    .confirmationDialog(tempo.demo ? "Quitter la démo ?" : "Se déconnecter ?", isPresented: $demande, titleVisibility: .visible) {
                        Button(tempo.demo ? "Quitter la démo" : "Se déconnecter", role: .destructive) {
                            enCours = true
                            Task { await session.quitter() }
                        }
                        Button("Annuler", role: .cancel) {}
                    } message: {
                        Text("Les données gardées sur l'iPhone seront effacées. Rien ne change sur le serveur.")
                    }
            } header: { Titre("Accès") }
        }
        .listeTempo()
        .titre("Réglages")
        .refreshable { await montre.relire(tempo.api) }
        .tenirAJour { await montre.relire(tempo.api) }
    }
}
