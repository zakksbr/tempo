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

/// Note d'un critère. Celle d'un observateur se lit, sans se modifier.
struct FeuilleNote: View {
    @Environment(\.dismiss) private var fermer
    @Environment(Tempo.self) private var tempo
    private let modele: ModeleMatch
    private let critere: Critere
    private let note: Note?

    @State private var niveau: Niveau?
    @State private var raison: String

    init(modele: ModeleMatch, critere: Critere) {
        (self.modele, self.critere) = (modele, critere)
        let note = modele.detail?.notes.first { $0.critere == critere.cle }
        self.note = note
        _niveau = State(initialValue: note?.niveau)
        _raison = State(initialValue: note?.raison ?? "")
    }

    private func enregistrer() async throws {
        let texte = niveau == nil ? "" : raison
        try await tempo.api.noter(critere: critere.cle, niveau: niveau, raison: texte, match: modele.id)
        // les autres notes ont pu changer pendant l'envoi
        let autres = (modele.detail?.notes ?? []).filter { $0.critere != critere.cle }
        modele.changerNotes(autres + (niveau.map { [Note(critere: critere.cle, niveau: $0, raison: texte)] } ?? []))
        Task { await tempo.relireLesMatchs() }
    }

    var body: some View {
        if let note, note.auteur == .observateur {
            NavigationStack {
                List {
                    Text(critere.nom).font(.headline).ligne(separateur: false)
                    Text(note.niveau.nom).fontWeight(.semibold).foregroundStyle(Color.niveau(note.niveau)).ligne(separateur: false)
                    if !note.raison.isEmpty { Paragraphes(texte: note.raison).ligne(separateur: false) }
                }
                .listeTempo()
                .titre("Note de l'observateur")
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Fermer") { fermer() } } }
            }
            .presentationDetents([.medium, .large])
        } else {
            Feuille(titre: "Grille JAD", enregistrer: enregistrer) {
                Section {
                    Picker("Niveau", selection: $niveau) {
                        ForEach(Niveau.allCases) { Text($0.nom).tag(Niveau?.some($0)) }
                        Text("Pas noté").tag(Niveau?.none)
                    }
                    .pickerStyle(.inline)
                    .labelsHidden()
                } header: {
                    Text(critere.nom).font(.headline).foregroundStyle(.white).textCase(nil)
                }
                .listRowBackground(Color.fondClair)
                if niveau != nil {
                    Section("Pourquoi") {
                        TextField("Pourquoi", text: $raison, prompt: Text("Le fait précis, avec la minute"), axis: .vertical).lineLimit(2...)
                    }
                    .listRowBackground(Color.fondClair)
                }
            }
        }
    }
}
