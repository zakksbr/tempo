import SwiftUI
import TempoKit
import UIKit

// MARK: - Rapports

/// Rapports d'après-match : ce que l'arbitre a vu, mis au propre par Claude ou Qwen, relu puis copié vers le portail.
private struct Rapports: View {
    @Environment(Tempo.self) private var tempo
    let match: Match
    let timeline: [LigneTimeline]
    let reponses: Reponses<Rapport>

    @State private var sujet: Int?
    @State private var faits = ""

    private var cartons: [LigneTimeline] { timeline.filter { $0.type == .carton && $0.id != nil } }

    init(match: Match, timeline: [LigneTimeline], reponses: Reponses<Rapport>) {
        (self.match, self.timeline, self.reponses) = (match, timeline, reponses)
        // une exclusion demande un rapport : elle est proposée d'abord
        _sujet = State(initialValue: timeline.first { $0.couleur == .rouge }?.id)
    }

    var body: some View {
        if !reponses.liste.isEmpty || !reponses.branches.possibles.isEmpty {
            Section {
                ForEach(reponses.liste) { vue($0) }
                if !reponses.branches.possibles.isEmpty { demande }
            } header: { Titre("Rapport") }
        }
    }

    @ViewBuilder private func vue(_ r: Rapport) -> some View {
        Text(r.titre).font(.headline).ligne(separateur: false)
        if r.enAttente { AttenteReponse(reponse: r) { effacer(r) } }
        if r.etat == .echec {
            Erreur(message: "Brouillon raté : \(r.erreur ?? "raison inconnue")")
            ChoixRedacteur(titre: "Réessayer avec", branches: reponses.branches, possible: !reponses.occupe) { choix in
                Task { await reponses.faire { try await $0.relancer(rapport: r.id, a: choix) } }
            }
            Button("Abandonner") { effacer(r) }.ligne(separateur: false)
        }
        if r.etat == .pret, let resultat = r.resultat {
            RapportPret(rapport: r, texte: resultat.texte, api: tempo.api) { effacer(r) }.id("\(r.id)-\(r.fini ?? "")")
        }
    }

    private func effacer(_ r: Rapport) { Task { await reponses.faire { try await $0.effacer(rapport: r.id) } } }

    @ViewBuilder private var demande: some View {
        Picker("Sujet", selection: $sujet) {
            ForEach(cartons, id: \.id) { Text(Rapport.sujet($0, match: match)).tag($0.id) }
            Text("Incident ou observations").tag(Int?.none)
        }
        .ligne(separateur: false)
        ZoneTexte(nom: "Ce que vous avez vu", invite: "L'endroit, l'action, ce que vous avez vu, la réaction du joueur, la reprise du jeu. Des numéros, aucun nom.", texte: $faits, lignes: 4)
            .ligne(separateur: false)
        Erreur(message: reponses.erreur)
        ChoixRedacteur(titre: "Rédiger avec", branches: reponses.branches, possible: !reponses.occupe && !faits.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) { choix in
            Task { if await reponses.faire({ try await $0.rediger(faits: faits, evenement: sujet, a: choix, match: match.id) }) { faits = "" } }
        }
    }
}

/// Rapport écrit : relu, retouché, puis copié. Les retouches s'enregistrent seules.
private struct RapportPret: View {
    let rapport: Rapport
    let supprimer: () -> Void

    @State private var texte: String
    @State private var copie = false
    @State private var etat = EtatSaisie.repos
    @State private var enregistrement: Enregistrement<String>?
    @State private var suppression = false
    private let api: Api

    init(rapport: Rapport, texte: String, api: Api, supprimer: @escaping () -> Void) {
        (self.rapport, self.api, self.supprimer) = (rapport, api, supprimer)
        _texte = State(initialValue: texte)
    }

    var body: some View {
        ZoneTexte(nom: "Rapport, \(rapport.titre)", texte: Binding(get: { texte }, set: { changer($0) }), lignes: 6, maximum: 10000)
            .ligne(separateur: false)
            .onAppear(perform: preparer)
            .onDisappear { if let enregistrement { Task { await enregistrement.vider() } } }
        ForEach([Rapport.alerteTrous(texte), rapport.alerteNombres].compactMap { $0 }, id: \.self) {
            Text($0).font(.subheadline).foregroundStyle(Color.jauneTempo).ligne(separateur: false)
        }
        if case .echec(let raison) = etat { Erreur(message: "Retouches pas enregistrées : \(raison)") }
        HStack {
            Button("Supprimer", role: .destructive) { suppression = true }
                .foregroundStyle(Color.rougeTempo)
                .confirmationDialog("Supprimer ce rapport ?", isPresented: $suppression, titleVisibility: .visible) {
                    Button("Supprimer", role: .destructive, action: supprimer)
                    Button("Annuler", role: .cancel) {}
                }
            Spacer()
            Button(copie ? "Copié" : "Copier", action: copier).fontWeight(.semibold)
        }
        .buttonStyle(.borderless)
        .ligne()
    }

    private func preparer() {
        guard enregistrement == nil else { return }
        enregistrement = Enregistrement(envoyer: { [api, id = rapport.id] in try await api.retoucher(rapport: id, $0) }, surEtat: { etat = $0 })
    }

    private func changer(_ nouveau: String) {
        guard nouveau != texte else { return }
        (texte, copie) = (nouveau, false)
        enregistrement?.noter(nouveau)
    }

    /// Copié, donc relu : il servira de modèle au suivant.
    private func copier() {
        UIPasteboard.general.string = texte
        copie = true
        enregistrement?.noter(texte)
    }
}
