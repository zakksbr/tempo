import SwiftUI
import TempoKit

/// Débrief : les notes à chaud, ce que Claude ou Qwen en tire, la grille JAD, et un bouton pour valider.
struct VoletDebrief: View {
    @Environment(Tempo.self) private var tempo
    let modele: ModeleMatch
    let detail: DetailMatch
    let entete: EnteteMatch

    @State private var critere: Critere?
    @State private var reponses: Reponses<Echange>?
    @State private var anciens = false

    private var m: Match { detail.match }

    var body: some View {
        List {
            entete
            notesAChaud
            if let reponses { suite(reponses) }
            anciensConstats
        }
        .listeTempo()
        .task(id: m.id) {
            let r = reponses ?? Reponses(.discussion(.match(m.id)), api: tempo.api)
            reponses = r
            await r.relire()
        }
        .task(id: reponses?.attendue) {
            // la relecture de la grille ne dépend pas de cet écran : elle finit même s'il se ferme
            if await reponses?.attendre() == true { Task { await relireLaGrille() } }
        }
        .refreshable {
            await modele.relire(tempo)
            await reponses?.relire()
        }
        .sheet(item: $critere) { FeuilleNote(modele: modele, critere: $0) }
    }

    @ViewBuilder private func suite(_ reponses: Reponses<Echange>) -> some View {
        let aValider = reponses.liste.aValider(notes: detail.notes)
        Discussion(reponses: reponses, sujet: .match(m.id), titre: "Le débrief", demandes: .debrief, inviteDebut: "Débriefer avec", inviteRefaire: "Refaire avec",
                   principal: !aValider, avant: { await modele.enregistrer() }) {
            AGarder(reponses: reponses, geste: "Retirer", garder: false)
        }
        GrilleMatch(notes: detail.notes) { critere = $0 }
        if aValider {
            Button { Task { await valider(reponses) } } label: { Text("Valider le débrief") }
                .boutonPrincipal()
                .disabled(reponses.occupe)
                .ligne(separateur: false)
        } else if !reponses.attendue, !detail.notes.isEmpty {
            Text("Débrief validé.\((modele.bilan?.texte ?? m.bilan).isEmpty && detail.debriefs.isEmpty ? "" : " Qwen le retient.")").font(.subheadline).foregroundStyle(Color.gris).ligne(separateur: false)
        }
    }

    @ViewBuilder private var notesAChaud: some View {
        Section {
            if let bilan = modele.bilan {
                ZoneTexte(nom: "Vos notes à chaud", invite: "Ce qui a marché, ce qui a coincé, en vrac. Des numéros, aucun nom de joueur.",
                          texte: Binding(get: { bilan.texte }, set: { modele.changer(Bilan(texte: $0, ressenti: bilan.ressenti)) }))
                    .ligne(separateur: false)
                Picker("Ressenti", selection: Binding(get: { bilan.ressenti }, set: { modele.changer(Bilan(texte: bilan.texte, ressenti: $0)) })) {
                    Text("Pas noté").tag(Int?.none)
                    ForEach(Array(Regles.ressentis.enumerated()), id: \.offset) { i, nom in Text(nom).tag(Int?.some(i + 1)) }
                }
                .ligne(separateur: false)
                EtatEnregistrement(etat: modele.etat) { Task { await modele.enregistrer() } }.ligne(separateur: false)
            }
        } header: { Titre("Vos notes à chaud") }
    }

    private func valider(_ reponses: Reponses<Echange>) async {
        let valide = await reponses.faire { modele.changerNotes(try await $0.validerDebrief(m.id)) }
        if valide { await tempo.relireLesMatchs() }
    }

    private func relireLaGrille() async {
        await modele.relire(tempo)
        await tempo.relireLesMatchs()
    }

    @ViewBuilder private var anciensConstats: some View {
        let ecrits = Regles.themes.compactMap { t in
            detail.debriefs.first { $0.theme == t.cle && !($0.constat.isEmpty && $0.aTravailler.isEmpty) }.map { AncienConstat(theme: t, constat: $0) }
        }
        if !ecrits.isEmpty {
            DisclosureGroup("Vos anciens constats", isExpanded: $anciens) {
                ForEach(ecrits) { e in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(e.theme.nom).fontWeight(.semibold)
                        TexteConstat(constat: e.constat)
                    }
                    .ligne()
                }
            }
            .ligne()
        }
    }

    private struct AncienConstat: Identifiable {
        let theme: Theme
        let constat: Constat
        var id: String { theme.cle }
    }
}

struct TexteConstat: View {
    let constat: Constat

    var body: some View {
        if !constat.constat.isEmpty { Paragraphes(texte: constat.constat) }
        if !constat.aTravailler.isEmpty { Text("À travailler : \(constat.aTravailler)").foregroundStyle(Color.gris) }
    }
}
