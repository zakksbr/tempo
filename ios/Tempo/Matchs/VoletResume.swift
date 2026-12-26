import SwiftUI
import TempoKit
import UIKit

/// Fiche du match et ses chiffres, rapports, export et suppression.
struct VoletResume: View {
    @Environment(Tempo.self) private var tempo
    let detail: DetailMatch
    let entete: EnteteMatch
    let supprime: () -> Void

    @State private var rapports: Reponses<Rapport>?
    @State private var export: FichierExport?
    @State private var suppression = false
    @State private var erreur: String?

    private var m: Match { detail.match }

    var body: some View {
        List {
            entete
            Section { Lignes(lignes: detail.resume()) }
            if !m.notes.isEmpty {
                Section {
                    Paragraphes(texte: m.notes).ligne(separateur: false)
                } header: { Titre("Avant le match") }
            }
            if let rapports { Rapports(match: m, timeline: detail.compteRendu?.timeline ?? [], reponses: rapports) }
            Section {
                Erreur(message: erreur)
                if detail.compteRendu != nil { Button("Exporter") { Task { await exporter() } }.ligne(separateur: false) }
                boutonSupprimer
            }
        }
        .listeTempo()
        .task(id: m.id) {
            guard detail.estPasse() else { return }
            let r = rapports ?? Reponses(.rapports(m.id), api: tempo.api)
            rapports = r
            await r.relire()
        }
        .task(id: rapports?.attendue) { _ = await rapports?.attendre() }
        .sheet(item: $export) { Partage(fichier: $0.url).presentationDetents([.medium, .large]) }
    }

    private var boutonSupprimer: some View {
        Button("Supprimer le match", role: .destructive) { suppression = true }
            .foregroundStyle(Color.rougeTempo)
            .ligne(separateur: false)
            .confirmationDialog("Supprimer \(m.affiche) ?", isPresented: $suppression, titleVisibility: .visible) {
                Button("Supprimer", role: .destructive) { Task { await supprimer() } }
                Button("Annuler", role: .cancel) {}
            } message: {
                if detail.compteRendu != nil { Text("La timeline, les données et les notes seront effacées définitivement.") }
            }
    }

    private func exporter() async {
        do {
            let texte = try await tempo.api.export(m.id)
            let nom = "\(m.date.prefix(10))-\(m.equipeDom)-\(m.equipeExt).md".lowercased().replacingOccurrences(of: "/", with: "-")
            let url = URL.temporaryDirectory.appending(path: nom)
            try Data(texte.utf8).write(to: url, options: .atomic)
            (export, erreur) = (FichierExport(url: url), nil)
        } catch {
            erreur = error.phrase
        }
    }

    private func supprimer() async {
        do {
            try await tempo.api.supprimer(m.id)
            supprime()
            await tempo.relireLesMatchs()
        } catch {
            erreur = error.phrase
        }
    }
}

private struct FichierExport: Identifiable {
    let url: URL
    var id: URL { url }
}

/// Feuille de partage d'iOS.
private struct Partage: UIViewControllerRepresentable {
    let fichier: URL

    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: [fichier], applicationActivities: nil)
    }

    func updateUIViewController(_ controleur: UIActivityViewController, context: Context) {}
}

// MARK: - Rapports

/// Rapports d'après-match : ce que l'arbitre a vu, mis au propre par Claude ou Qwen, relu puis copié vers le portail.
private struct Rapports: View {
    @Environment(Tempo.self) private var tempo
    let match: Match
    let timeline: [LigneTimeline]
    let reponses: Reponses<Rapport>

    @State private var sujet: Int?

    private var faits: Binding<String> {
        let cle = "rapport-\(match.id)"
        return Binding(get: { tempo.brouillons[cle] ?? "" }, set: { tempo.brouillons[cle] = $0 })
    }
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
        ZoneTexte(nom: "Ce que vous avez vu", invite: "L'endroit, l'action, ce que vous avez vu, la réaction du joueur, la reprise du jeu. Des numéros, aucun nom.", texte: faits, lignes: 4)
            .ligne(separateur: false)
        Erreur(message: reponses.erreur)
        ChoixRedacteur(titre: "Rédiger avec", branches: reponses.branches, possible: !reponses.occupe && !faits.wrappedValue.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) { choix in
            Task { if await reponses.faire({ try await $0.rediger(faits: faits.wrappedValue, evenement: sujet, a: choix, match: match.id) }) { faits.wrappedValue = "" } }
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
