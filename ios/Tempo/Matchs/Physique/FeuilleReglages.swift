import SwiftUI
import TempoKit

/// Corrections : position du terrain sous les positions GPS, et vraies heures de jeu. La carte suit les
/// curseurs, rien n'est enregistré avant « Enregistrer ».
struct FeuilleReglages: View {
    @Environment(Tempo.self) private var tempo
    let match: Match
    let physique: Physique
    let fait: @MainActor (AnalysePhysique) -> Void

    @State private var reglages: ReglagesPhysique
    @State private var recalcul = false

    init(match: Match, physique: Physique, fait: @escaping @MainActor (AnalysePhysique) -> Void) {
        (self.match, self.physique, self.fait) = (match, physique, fait)
        _reglages = State(initialValue: ReglagesPhysique(physique))
    }

    var body: some View {
        Feuille(titre: "Ajuster", possible: reglages.sontValables, enregistrer: enregistrer) {
            Section {
                CarteChaleur(positions: physique.positions, terrain: reglages.terrain).listRowInsets(EdgeInsets())
                Text(reglages.terrain.orientation).font(.subheadline).foregroundStyle(Color.gris)
            }
            .listRowBackground(Color.fond)
            Section("Terrain") {
                Curseur(nom: "Sens", unite: "degrés", valeur: $reglages.angle, bornes: 0...359)
                Curseur(nom: "Vers la droite", unite: "m", valeur: $reglages.long, bornes: -40...40)
                Curseur(nom: "Vers le haut", unite: "m", valeur: $reglages.travers, bornes: -40...40)
                Curseur(nom: "Longueur", unite: "m", valeur: $reglages.longueur, bornes: 45...120)
                Curseur(nom: "Largeur", unite: "m", valeur: $reglages.largeur, bornes: 30...90)
            }
            .listRowBackground(Color.fondClair)
            Section {
                ForEach(reglages.periodes.indices, id: \.self) { i in
                    heure("Début, \(Physique.nomsPeriodes[sur: i] ?? "période")", $reglages.periodes[i].debut)
                    heure("Fin, \(Physique.nomsPeriodes[sur: i] ?? "période")", $reglages.periodes[i].fin)
                }
                if reglages.periodes.count == 1 {
                    Button("Ajouter la 2e mi-temps") {
                        reglages.periodes.append(Physique.Heures(debut: reglages.periodes[0].fin, fin: physique.enregistrement.fin))
                    }
                }
            } header: {
                Text("Heures de jeu")
            } footer: {
                Text("Enregistré par la montre de \(physique.enregistrement.debut) à \(physique.enregistrement.fin).")
            }
            .listRowBackground(Color.fondClair)
            Section {
                Toggle("Oublier mes corrections et tout recalculer", isOn: $recalcul)
            }
            .listRowBackground(Color.fondClair)
        }
    }

    private func heure(_ nom: String, _ texte: Binding<String>) -> some View {
        LabeledContent(nom) {
            TextField(nom, text: texte, prompt: Text("15:00:00"))
                .keyboardType(.numbersAndPunctuation)
                .multilineTextAlignment(.trailing)
                .monospacedDigit()
                .foregroundStyle(Physique.Heures.lire(texte.wrappedValue) == nil ? Color.rougeTempo : .white)
        }
    }

    private func enregistrer() async throws {
        fait(recalcul ? try await tempo.api.recalculer(match.id) : try await tempo.api.regler(reglages, match: match.id))
    }
}

private struct Curseur: View {
    let nom: String
    let unite: String
    @Binding var valeur: Double
    let bornes: ClosedRange<Double>

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(nom).foregroundStyle(Color.gris)
                Spacer()
                Text("\(Int(valeur)) \(unite)").monospacedDigit()
            }
            .font(.subheadline)
            .accessibilityHidden(true)
            Slider(value: $valeur, in: bornes, step: 1) { Text(nom) }.accessibilityValue("\(Int(valeur)) \(unite)")
        }
    }
}
