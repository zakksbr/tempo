import SwiftUI
import TempoKit

/// Nouveau match, ou modification.
struct FormulaireMatch: View {
    @Environment(Tempo.self) private var tempo
    private let match: Match?
    /// Reçoit le numéro du match enregistré.
    private let suite: @MainActor (Int) -> Void

    @State private var fiche: FicheMatch
    @State private var quand: Date

    init(_ match: Match? = nil, suite: @escaping @MainActor (Int) -> Void) {
        self.match = match
        self.suite = suite
        let fiche = match.map { FicheMatch($0) } ?? FicheMatch()
        _fiche = State(initialValue: fiche)
        _quand = State(initialValue: DateMatch(fiche.date)?.date() ?? Date())
    }

    var body: some View {
        Feuille(titre: match == nil ? "Nouveau match" : "Modifier le match", possible: fiche.estComplete, enregistrer: enregistrer) {
            Section {
                DatePicker("Date et heure", selection: $quand)
                TextField("Stade", text: $fiche.stade)
            }
            .listRowBackground(Color.fondClair)
            equipe("Domicile", nom: $fiche.nomDom, abreviation: $fiche.equipeDom, couleur: $fiche.couleurDom)
            equipe("Extérieur", nom: $fiche.nomExt, abreviation: $fiche.equipeExt, couleur: $fiche.couleurExt)
            if match != nil { apresMatch }
            reglement
            Section("Notes d'avant-match") {
                TextField("Notes d'avant-match", text: $fiche.notes, prompt: Text("Numéro de match, consignes (aucun nom de joueur)"), axis: .vertical).lineLimit(3...)
            }
            .listRowBackground(Color.fondClair)
        }
    }

    private func equipe(_ titre: String, nom: Binding<String>, abreviation: Binding<String>, couleur: Binding<Int>) -> some View {
        Section {
            TextField("Nom complet, facultatif", text: nom).textInputAutocapitalization(.words)
            TextField("Abréviation sur la montre", text: Binding(get: { abreviation.wrappedValue }, set: { abreviation.wrappedValue = FicheMatch.abreger($0) }))
                .textInputAutocapitalization(.characters)
                .autocorrectionDisabled()
            ChoixCouleur(choix: couleur)
        } header: {
            Text(titre)
        }
        .listRowBackground(Color.fondClair)
    }

    private var reglement: some View {
        Section("Règlement") {
            TextField("Compétition : D1, poule A, J7", text: $fiche.epreuve)
            Picker("En cas d'égalité", selection: $fiche.competition) { options(Regles.competitionsCourtes) }
            Picker("Catégorie", selection: Binding(get: { fiche.categorie }, set: { fiche.choisir(categorie: $0) })) { options(Regles.categories) }
            Stepper("Minutes par période : \(fiche.duree)", value: $fiche.duree, in: 20...60)
            Toggle("Carton blanc", isOn: $fiche.cartonBlanc)
            Picker("Rôle", selection: $fiche.role) { options(Regles.roles) }
        }
        .listRowBackground(Color.fondClair)
    }

    private var apresMatch: some View {
        Section {
            LabeledContent("Score final") {
                HStack {
                    buts("Buts à domicile", $fiche.scoreDom)
                    Text("-")
                    buts("Buts à l'extérieur", $fiche.scoreExt)
                }
            }
            LabeledContent("Indemnité (€)") {
                TextField("Indemnité", text: $fiche.indemnite, prompt: Text("Facultatif")).keyboardType(.decimalPad).multilineTextAlignment(.trailing)
            }
        } header: {
            Text("Après le match")
        } footer: {
            Text("Sans score saisi, celui de la timeline est repris.")
        }
        .listRowBackground(Color.fondClair)
    }

    private func buts(_ nom: String, _ texte: Binding<String>) -> some View {
        TextField(nom, text: texte, prompt: Text("0")).keyboardType(.numberPad).multilineTextAlignment(.center).frame(width: 48)
    }

    private func options(_ noms: [String]) -> some View {
        ForEach(Array(noms.enumerated()), id: \.offset) { i, nom in Text(nom).tag(i) }
    }

    private func enregistrer() async throws {
        var envoi = fiche
        // une heure inconnue (minuit) reste inconnue tant que la date n'est pas touchée
        envoi.date = DateMatch.texte(de: quand)
        let m = if let match { try await tempo.api.modifier(match.id, envoi) } else { try await tempo.api.creer(envoi) }
        Task { await tempo.relireLesMatchs() }
        suite(m.id)
    }
}

/// Couleur du maillot, parmi celles de la montre.
private struct ChoixCouleur: View {
    @Binding var choix: Int
    @ScaledMetric private var taille = 30.0

    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 44))], spacing: 4) {
            ForEach(Array(Regles.nomsCouleurs.enumerated()), id: \.offset) { i, nom in
                Button { choix = i } label: {
                    Rectangle()
                        .fill(Color.equipe(i))
                        .frame(width: taille, height: taille)
                        .padding(4)
                        .overlay { if choix == i { Rectangle().stroke(.white, lineWidth: 2) } }
                        .frame(minWidth: 44, minHeight: 44)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(nom)
                .accessibilityAddTraits(choix == i ? .isSelected : [])
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Couleur")
    }
}
