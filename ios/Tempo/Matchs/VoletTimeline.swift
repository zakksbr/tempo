import SwiftUI
import TempoKit

/// Saisie d'un événement oublié, ou correction.
private struct FeuilleEvenement: View {
    @State var saisie: SaisieEvenement
    let nouveau: Bool
    let equipes: [String]
    let enregistrer: @MainActor (SaisieEvenement) async throws -> Void
    let supprimer: @MainActor () async throws -> Void

    var body: some View {
        Feuille(titre: nouveau ? "Ajouter un événement" : saisie.titre, possible: saisie.manque == nil, enregistrer: { try await enregistrer(saisie) }) {
            Section {
                if nouveau {
                    Picker("Type", selection: $saisie.type) { ForEach(SaisieEvenement.types, id: \.type) { Text($0.nom).tag($0.type) } }
                }
                Picker("Équipe", selection: $saisie.equipe) {
                    ForEach(Array(equipes.enumerated()), id: \.offset) { i, nom in Text(nom).tag(Int?.some(i)) }
                }
                .pickerStyle(.segmented)
                if saisie.type == .carton {
                    Picker("Couleur", selection: Binding(get: { saisie.carton }, set: { (saisie.carton, saisie.motif) = ($0, nil) })) {
                        ForEach(Carton.allCases) { Text($0.nom).tag($0) }
                    }
                    .pickerStyle(.segmented)
                }
            }
            .listRowBackground(Color.fondClair)
            Section {
                nombre("Minute", $saisie.minute)
                nombre("Temps additionnel", $saisie.ajoutees, invite: "+")
                nombre(saisie.type == .remplacement ? "Sort" : "Numéro", $saisie.numero)
                if saisie.type == .remplacement { nombre("Entre", $saisie.entrant) }
                if saisie.type == .carton, saisie.carton != .blanc {
                    Picker("Motif", selection: $saisie.motif) {
                        Text("Non noté").tag(String?.none)
                        ForEach(Regles.motifs(pour: saisie.carton)) { Text($0.nom).tag(String?.some($0.code)) }
                    }
                    .pickerStyle(.navigationLink)
                }
            } footer: {
                Text(saisie.manque ?? "Le temps additionnel se note 45 et 2, ou 90 et 3.")
            }
            .listRowBackground(Color.fondClair)
            if !nouveau { BoutonSupprimer(question: "Supprimer cet événement ?", action: supprimer) }
        }
    }

    private func nombre(_ nom: String, _ texte: Binding<String>, invite: String = "?") -> some View {
        LabeledContent(nom) {
            TextField(nom, text: texte, prompt: Text(invite)).keyboardType(.numberPad).multilineTextAlignment(.trailing).monospacedDigit()
        }
    }
}
