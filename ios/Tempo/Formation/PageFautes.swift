import SwiftUI
import TempoKit

/// Fautes : des actions filmées à juger, ce que montrent les réponses, puis de quoi apprendre à voir,
/// qualifier et sanctionner.
struct PageFautes: View {
    @Environment(Tempo.self) private var tempo
    let choix: ChoixPartie

    private var fiches: [Fiche] { (tempo.fiches.valeur ?? []).filter { $0.rubrique == .formation } }

    var body: some View {
        PageDeSeries(choix: choix, retenir: \.estFauteAJuger) { actions, commencer in
            if !actions.isEmpty { fautes(actions, commencer) }
            if !fiches.isEmpty || actions.isEmpty { ListeFiches(fiches: fiches) }
        }
    }

    @ViewBuilder private func fautes(_ actions: [Question], _ commencer: @escaping ([QuestionPosee]) -> Void) -> some View {
        let ratees = actions.filter { $0.juste == false }
        Button("Juger \(Nombres.accord(min(Quiz.taille, actions.count), "action"))") { commencer(Quiz.composer(actions)) }.boutonPrincipal().ligne(separateur: false)
        if let phrase = BilanFautes(actions).phrase { Text(phrase).font(.subheadline).foregroundStyle(Color.gris).ligne(separateur: false) }
        if !ratees.isEmpty { Button("Revoir mes erreurs (\(ratees.count))") { commencer(Quiz.composer(ratees)) }.ligne(separateur: false) }
        Themes(titre: "Par geste", mot: "action", questions: actions, commencer: commencer)
        NavigationLink("La détection des fautes dans vos matchs", value: Page.theme("lecture")).ligne()
    }
}
