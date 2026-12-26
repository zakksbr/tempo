import SwiftUI
import TempoKit

/// Page d'où partent des séries de questions : celles que `retenir` garde, relues à l'ouverture et
/// après chaque série.
struct PageDeSeries<Contenu: View>: View {
    @Environment(Tempo.self) private var tempo
    let choix: ChoixPartie
    let retenir: (Question) -> Bool
    /// Les questions de la page, et de quoi lancer une série.
    @ViewBuilder let contenu: ([Question], @escaping ([QuestionPosee]) -> Void) -> Contenu

    @State private var enCours: SerieEnCours?

    var body: some View {
        List {
            choix
            BandeauDemo()
            Fraicheur(donnee: tempo.quiz)
            if let toutes = tempo.quiz.valeur {
                contenu(toutes.filter(retenir)) { enCours = SerieEnCours(Serie($0), api: tempo.api) }
            } else if tempo.quiz.erreur == nil {
                Attente()
            }
        }
        .listeTempo()
        .refreshable { [tempo] in await tempo.relireLaFormation() }
        .tenirAJour { [tempo] in await tempo.relireLaFormation() }
        .fullScreenCover(item: $enCours, onDismiss: { [tempo] in Task { await tempo.relireLaFormation() } }) { PageSerie(enCours: $0) }
    }
}

/// Une ligne par thème, avec son bilan. La toucher lance une série sur ce thème.
struct Themes: View {
    let titre: String
    /// Ce qui est compté : « question », « action » ou « carte ».
    let mot: String
    var juste = "juste"
    let questions: [Question]
    /// Série tirée d'un thème.
    var choisir: ([Question]) -> [QuestionPosee] = { Quiz.composer($0) }
    let commencer: ([QuestionPosee]) -> Void

    var body: some View {
        Section {
            ForEach(Quiz.parTheme(questions)) { t in
                Button { commencer(choisir(t.questions)) } label: {
                    LabeledContent {
                        Text(t.bilan(mot, juste: juste)).font(.subheadline).monospacedDigit().foregroundStyle(Color.gris)
                    } label: {
                        Text(t.nom).foregroundStyle(.white)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .ligne()
            }
        } header: { Titre(titre) }
    }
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

    func repondre(_ juste: Bool, choisi: String?) {
        guard let q = serie.courante else { return }
        serie.noter(juste)
        Task {
            do {
                avis = try await api.repondre(q.id, juste: juste, choisi: choisi) ? nil : "Hors ligne : vos réponses partiront dès que le serveur répond."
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
                if let q = serie.courante, q.question.estCarte {
                    VueCarte(carte: q.question, avis: enCours.avis) { sue in
                        enCours.repondre(sue, choisi: nil)
                        enCours.suivante()
                    }
                    .id(serie.position)
                } else if let q = serie.courante {
                    VueQuestion(posee: q, derniere: serie.estDerniere, avis: enCours.avis, repondre: { enCours.repondre($0, choisi: $1) }, suivante: enCours.suivante).id(serie.position)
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
            Button(serie.deCartes ? "Autre paquet" : "Autre série") { fermer() }.boutonPrincipal().ligne(separateur: false)
            if !serie.ratees.isEmpty {
                Section {
                    ForEach(serie.ratees) { q in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(q.question.question).fontWeight(.semibold)
                            if let bonne = q.bonne { Text(bonne).foregroundStyle(Color.texteDoux) }
                        }
                        .accessibilityElement(children: .combine)
                        .ligne()
                    }
                    Button(serie.deCartes ? "Refaire ces cartes" : "Refaire ces questions") { enCours.refaireLesRatees() }.ligne(separateur: false)
                } header: { Titre("À revoir") }
            }
        }
        .listeTempo()
    }
}
