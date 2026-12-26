import SwiftUI
import TempoKit

/// Quiz : une série de dix, à l'écrit, en vidéo, sur ses erreurs ou sur un thème.
struct PageQuiz: View {
    let choix: ChoixPartie

    var body: some View {
        PageDeSeries(choix: choix, retenir: { !$0.estFauteAJuger && !$0.estCarte }) { questions, commencer in
            if questions.isEmpty {
                Vide(texte: "Rien ici pour l'instant.")
            } else {
                departs(questions, commencer)
                Themes(titre: "Par thème", mot: "question", questions: questions, commencer: commencer)
            }
        }
    }

    @ViewBuilder private func departs(_ questions: [Question], _ commencer: @escaping ([QuestionPosee]) -> Void) -> some View {
        let ecrites = questions.filter { !$0.estFilmee }
        let filmees = questions.filter(\.estFilmee)
        let ratees = questions.filter { $0.juste == false }
        VStack(spacing: 10) {
            if !ecrites.isEmpty { Button(Nombres.accord(min(Quiz.taille, ecrites.count), "question")) { commencer(Quiz.composer(ecrites)) }.boutonPrincipal() }
            if !filmees.isEmpty { Button(Nombres.accord(min(Quiz.taille, filmees.count), "vidéo")) { commencer(Quiz.composer(filmees)) }.boutonPrincipal() }
        }
        .ligne(separateur: false)
        if !ratees.isEmpty { Button("Revoir mes erreurs (\(ratees.count))") { commencer(Quiz.composer(ratees)) }.ligne(separateur: false) }
    }
}
