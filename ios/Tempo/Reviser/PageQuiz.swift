import SwiftUI
import TempoKit

/// Quiz : une série de dix, à l'écrit, en vidéo, sur ses erreurs ou sur un thème.
struct PageQuiz: View {
    @Environment(Tempo.self) private var tempo
    let choix: ChoixPartie

    @State private var enCours: SerieEnCours?

    private var questions: [Question] { tempo.quiz.valeur ?? [] }

    var body: some View {
        List {
            choix
            BandeauDemo()
            Fraicheur(donnee: tempo.quiz)
            if tempo.quiz.valeur == nil {
                if tempo.quiz.erreur == nil { Attente() }
            } else if questions.isEmpty {
                Vide(texte: "Rien ici pour l'instant.")
            } else {
                departs
                themes
            }
        }
        .listeTempo()
        .refreshable { await relire() }
        .tenirAJour { await relire() }
        .fullScreenCover(item: $enCours, onDismiss: { Task { await relire() } }) { PageSerie(enCours: $0) }
    }

    private func relire() async {
        _ = try? await tempo.api.envoyerLesReponses()
        await tempo.quiz.relire(tempo.api)
    }

    @ViewBuilder private var departs: some View {
        let ecrites = questions.filter { !$0.estFilmee }
        let filmees = questions.filter(\.estFilmee)
        let ratees = questions.filter { $0.juste == false }
        VStack(spacing: 10) {
            if !ecrites.isEmpty { depart(Nombres.accord(min(Quiz.taille, ecrites.count), "question"), ecrites) }
            if !filmees.isEmpty { depart(Nombres.accord(min(Quiz.taille, filmees.count), "vidéo"), filmees) }
        }
        .ligne(separateur: false)
        if !ratees.isEmpty { Button("Revoir mes erreurs (\(ratees.count))") { commencer(Quiz.composer(ratees)) }.ligne(separateur: false) }
    }

    private func depart(_ nom: String, _ liste: [Question]) -> some View {
        Button { commencer(Quiz.composer(liste)) } label: { Text(nom) }.boutonPrincipal()
    }

    private var themes: some View {
        Section {
            ForEach(Quiz.parTheme(questions)) { t in
                Button { commencer(Quiz.composer(t.questions)) } label: {
                    LabeledContent {
                        Text(t.bilan).font(.subheadline).monospacedDigit().foregroundStyle(Color.gris)
                    } label: {
                        Text(t.nom).foregroundStyle(.white)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .ligne()
            }
        } header: { Titre("Par thème") }
    }

    private func commencer(_ liste: [QuestionPosee]) { enCours = SerieEnCours(Serie(liste), api: tempo.api) }
}

/// Série et réponses envoyées au fur et à mesure.
@MainActor
@Observable
final class SerieEnCours: Identifiable {
    private(set) var serie: Serie
    /// Réponses gardées hors ligne, ou refusées.
    private(set) var avis: String?
    @ObservationIgnored private let api: Api

    init(_ serie: Serie, api: Api) { (self.serie, self.api) = (serie, api) }

    func repondre(_ juste: Bool) {
        guard let q = serie.courante else { return }
        serie.noter(juste)
        Task {
            do {
                avis = try await api.repondre(q.id, juste: juste) ? nil : "Hors ligne : vos réponses partiront dès que le serveur répond."
            } catch {
                avis = "Réponse non enregistrée : \(error.phrase)."
            }
        }
    }

    func suivante() { serie.suivante() }

    func refaireLesRatees() { serie = Serie(Quiz.preparer(serie.ratees.map(\.question))) }
}

/// Série en cours, plein écran, puis son résultat.
private struct PageSerie: View {
    @Environment(\.dismiss) private var fermer
    let enCours: SerieEnCours

    private var serie: Serie { enCours.serie }

    var body: some View {
        NavigationStack {
            Group {
                if let q = serie.courante {
                    VueQuestion(posee: q, derniere: serie.estDerniere, avis: enCours.avis, repondre: enCours.repondre, suivante: enCours.suivante).id(serie.position)
                } else {
                    resultat
                }
            }
            .background(Color.fond)
            .titre(serie.estFinie ? "Résultat" : serie.avancee)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(serie.estFinie ? "Fermer" : "Arrêter") { fermer() } } }
        }
    }

    private var resultat: some View {
        List {
            Text(serie.score).font(.largeTitle.bold()).monospacedDigit().ligne(separateur: false)
            if let avis = enCours.avis { Text(avis).font(.subheadline).foregroundStyle(Color.jauneTempo).ligne(separateur: false) }
            Button("Autre série") { fermer() }.boutonPrincipal().ligne(separateur: false)
            if !serie.ratees.isEmpty {
                Section {
                    ForEach(serie.ratees) { q in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(q.question.question).fontWeight(.semibold)
                            Text(q.bonne ?? q.question.source).foregroundStyle(Color.texteDoux)
                        }
                        .accessibilityElement(children: .combine)
                        .ligne()
                    }
                    Button("Refaire ces questions") { enCours.refaireLesRatees() }.ligne(separateur: false)
                } header: { Titre("À revoir") }
            }
        }
        .listeTempo()
    }
}
