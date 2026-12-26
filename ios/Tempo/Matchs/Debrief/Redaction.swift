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

/// Une demande à Claude ou à Qwen, sa réponse, et de quoi y revenir.
struct Discussion<Suite: View>: View {
    @Environment(Tempo.self) private var tempo
    let reponses: Reponses<Echange>
    let sujet: Sujet
    let titre: String
    let demandes: DemandesToutesFaites
    let inviteDebut: String
    let inviteRefaire: String
    var principal = false
    /// À finir avant d'envoyer : une saisie en cours.
    var avant: @MainActor () async -> Void = {}
    /// Sous le texte : ce que la réponse propose de garder.
    @ViewBuilder let suite: Suite

    @State private var tout = false

    private var liste: [Echange] { reponses.liste }
    private var possible: Bool { !reponses.attendue && !reponses.branches.possibles.isEmpty }
    private var message: Binding<String> {
        let cle = "discussion-\(sujet)"
        return Binding(get: { tempo.brouillons[cle] ?? "" }, set: { tempo.brouillons[cle] = $0 })
    }
    private var net: String { message.wrappedValue.trimmingCharacters(in: .whitespacesAndNewlines) }

    var body: some View {
        if !liste.isEmpty || !reponses.branches.possibles.isEmpty {
            Section {
                if let e = liste.dernierDebrief { texte(e.debrief, de: e) }
                suite
                if !tout, liste.count > 1 { Button("Voir le début de la discussion") { tout = true }.ligne(separateur: false) }
                ForEach(tout ? liste : liste.suffix(1)) { echange($0) }
                Erreur(message: reponses.erreur)
                if possible { suivant }
            } header: { if !liste.isEmpty { Titre(titre) } }
        }
    }

    @ViewBuilder private func echange(_ e: Echange) -> some View {
        if !e.question.isEmpty, !demandes.contient(e.question) { Text(e.question).foregroundStyle(Color.gris).ligne(separateur: false) }
        if e.enAttente { AttenteReponse(reponse: e) { Task { await reponses.faire { try await $0.effacer(echange: e.id) } } } }
        if e.etat == .echec { Erreur(message: "Pas de réponse : \(e.erreur ?? "raison inconnue")") }
        if !e.reponse.isEmpty { texte(e.reponse, de: e) }
    }

    private func texte(_ texte: String, de e: Echange) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Paragraphes(texte: texte)
            if let signature = e.signature { Text(signature).font(.subheadline).foregroundStyle(Color.gris) }
        }
        .ligne(separateur: false)
    }

    @ViewBuilder private var suivant: some View {
        if let dernier = liste.last, dernier.etat == .echec {
            ChoixRedacteur(titre: "Réessayer avec", branches: reponses.branches, possible: !reponses.occupe) { demander(dernier.question, $0) }
        } else if liste.contains(where: { $0.etat == .pret }) {
            ZoneTexte(nom: "Corriger ou demander", invite: "Corriger, compléter, demander", texte: message, lignes: 1, maximum: 4000).ligne(separateur: false)
            ChoixRedacteur(titre: net.isEmpty ? inviteRefaire : "Envoyer à", branches: reponses.branches, possible: !reponses.occupe) {
                demander(net.isEmpty ? demandes.refaire : net, $0)
            }
        } else {
            ChoixRedacteur(titre: inviteDebut, branches: reponses.branches, principal: principal, possible: !reponses.occupe) { demander(demandes.premiere, $0) }
        }
    }

    private func demander(_ question: String, _ choix: Redacteur) {
        Task {
            await avant()
            if await reponses.faire({ try await $0.demander(question, a: choix, sujet: sujet) }) { message.wrappedValue = "" }
        }
    }
}

/// Ce qu'une réponse propose d'ajouter à Tempo, avec un geste sur chaque proposition.
struct AGarder: View {
    let reponses: Reponses<Echange>
    let geste: String
    let garder: Bool
    var fait: @MainActor () async -> Void = {}

    var body: some View {
        ForEach(reponses.liste.propositions) { p in
            VStack(alignment: .leading, spacing: 6) {
                Text("\(p.proposition.titre) : ").fontWeight(.semibold).foregroundStyle(.white) + Text(p.proposition.phrase).foregroundStyle(Color.texteDoux)
                if p.proposition.etat == .garde {
                    Text("Gardé").font(.subheadline).foregroundStyle(Color.gris)
                } else {
                    Button(geste) { Task { if await reponses.faire({ try await $0.traiter(p, garder: garder) }) { await fait() } } }
                        .buttonStyle(.borderless)
                        .disabled(reponses.occupe)
                }
            }
            .ligne()
        }
    }
}
