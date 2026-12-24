import SwiftUI
import TempoKit

/// Zone de texte qui grandit avec son contenu.
struct ZoneTexte: View {
    let nom: String
    var invite = ""
    @Binding var texte: String
    var lignes = 3
    var maximum = 5000

    var body: some View {
        TextField(nom, text: $texte, prompt: Text(invite).foregroundStyle(Color.gris), axis: .vertical)
            .lineLimit(lignes...)
            .padding(12)
            .background(Color.fondClair, in: RoundedRectangle(cornerRadius: 10))
            .accessibilityLabel(nom)
            .onChange(of: texte) { _, nouveau in
                if nouveau.count > maximum { texte = String(nouveau.prefix(maximum)) }
            }
    }
}

/// Feuille de saisie : Annuler à gauche, Enregistrer à droite, et l'erreur du serveur sous le formulaire.
struct Feuille<Contenu: View>: View {
    @Environment(\.dismiss) private var fermer
    let titre: String
    var valider = "Enregistrer"
    var possible = true
    /// La feuille se ferme si l'envoi réussit.
    let enregistrer: @MainActor () async throws -> Void
    @ViewBuilder let contenu: Contenu

    @State private var envoi = false
    @State private var erreur: String?

    var body: some View {
        NavigationStack {
            Form {
                contenu
                if let erreur {
                    Text(erreur.enPhrase)
                        .foregroundStyle(Color.rougeTempo)
                        .listRowBackground(Color.fond)
                }
            }
            .formulaireTempo()
            .titre(titre)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Annuler") { fermer() }.disabled(envoi) }
                ToolbarItem(placement: .confirmationAction) {
                    if envoi { ProgressView() } else { Button(valider) { lancer() }.disabled(!possible) }
                }
            }
            .interactiveDismissDisabled(envoi)
        }
        .presentationBackground(Color.fond)
    }

    private func lancer() {
        envoi = true
        erreur = nil
        Task {
            do {
                try await enregistrer()
                fermer()
            } catch {
                erreur = error.phrase
            }
            envoi = false
        }
    }
}

/// Correction d'un texte long : fiche, conseil ou exercice.
struct FeuilleTexte: View {
    let titre: String
    var invite = ""
    var maximum = 2000
    let enregistrer: @MainActor (String) async throws -> Void
    var supprimer: (@MainActor () async throws -> Void)?

    @State private var texte: String

    init(titre: String, texte: String = "", invite: String = "", maximum: Int = 2000,
         enregistrer: @escaping @MainActor (String) async throws -> Void, supprimer: (@MainActor () async throws -> Void)? = nil) {
        (self.titre, self.invite, self.maximum, self.enregistrer, self.supprimer) = (titre, invite, maximum, enregistrer, supprimer)
        _texte = State(initialValue: texte)
    }

    private var net: String { texte.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        Feuille(titre: titre, possible: !net.isEmpty, enregistrer: { try await enregistrer(net) }) {
            ZoneTexte(nom: titre, invite: invite, texte: $texte, lignes: 5, maximum: maximum)
                .listRowInsets(EdgeInsets())
                .listRowBackground(Color.fond)
            if let supprimer { BoutonSupprimer(question: "Supprimer ce texte ?", action: supprimer) }
        }
    }
}

/// Suppression confirmée, qui ferme la feuille.
struct BoutonSupprimer: View {
    @Environment(\.dismiss) private var fermer
    var nom = "Supprimer"
    let question: String
    var detail: String?
    let action: @MainActor () async throws -> Void

    @State private var demande = false
    @State private var erreur: String?

    var body: some View {
        Group {
            Button(nom, role: .destructive) { demande = true }
                .foregroundStyle(Color.rougeTempo)
                .confirmationDialog(question, isPresented: $demande, titleVisibility: .visible) {
                    Button(nom, role: .destructive) { lancer() }
                    Button("Annuler", role: .cancel) {}
                } message: {
                    if let detail { Text(detail) }
                }
            if let erreur { Text(erreur.enPhrase).foregroundStyle(Color.rougeTempo) }
        }
        .listRowBackground(Color.fond)
    }

    private func lancer() {
        Task {
            do {
                try await action()
                fermer()
            } catch {
                erreur = error.phrase
            }
        }
    }
}

/// État d'un enregistrement automatique.
struct EtatEnregistrement: View {
    let etat: EtatSaisie
    let reessayer: () -> Void

    var body: some View {
        switch etat {
        case .repos: EmptyView()
        case .enregistre: Text("Enregistré").font(.subheadline).foregroundStyle(Color.gris)
        case .echec(let raison):
            VStack(alignment: .leading, spacing: 6) {
                Text("Gardé sur l'iPhone, pas encore envoyé : \(raison).").font(.subheadline).foregroundStyle(Color.jauneTempo)
                Button("Réessayer", action: reessayer).buttonStyle(.borderless)
            }
        }
    }
}
