import SwiftUI
import TempoKit

/// Cartes de révision : vingt au hasard, celles à revoir, ou un paquet entier. Les paquets sont rangés
/// par rayon.
struct PageCartes: View {
    let choix: ChoixPartie

    var body: some View {
        PageDeSeries(choix: choix, retenir: \.estCarte) { cartes, commencer in
            if cartes.isEmpty {
                Vide(texte: "Rien ici pour l'instant.")
            } else {
                Button("Réviser \(Nombres.accord(min(Quiz.melange, cartes.count), "carte"))") { commencer(Quiz.composer(cartes, taille: Quiz.melange)) }
                    .boutonPrincipal()
                    .ligne(separateur: false)
                let aRevoir = cartes.filter { $0.juste == false }
                if !aRevoir.isEmpty { Button("À revoir (\(aRevoir.count))") { commencer(Quiz.entier(aRevoir)) }.ligne(separateur: false) }
                ForEach(Quiz.parGroupe(cartes)) { rayon in
                    Themes(titre: rayon.nom, mot: "carte", juste: "sue", questions: rayon.questions, choisir: { Quiz.entier($0) }, commencer: commencer)
                }
            }
        }
    }
}

/// Une carte : la question, puis la réponse et sa source. L'arbitre répond de tête, retourne la carte,
/// puis dit s'il savait.
struct VueCarte: View {
    @Environment(\.accessibilityReduceMotion) private var sansMouvement
    let carte: Question
    let avis: String?
    let repondre: (Bool) -> Void

    @State private var retournee = false

    var body: some View {
        VStack(spacing: 14) {
            if let avis { Text(avis).font(.subheadline).foregroundStyle(Color.jauneTempo).frame(maxWidth: .infinity, alignment: .leading) }
            ZStack {
                if retournee {
                    ScrollView { VersoDeCarte(carte: carte).padding(20) }
                        .modifier(Fond())
                        .transition(tour)
                } else {
                    recto.transition(.identity)
                }
            }
            if retournee {
                HStack(spacing: 10) {
                    reponse("À revoir", sue: false)
                    reponse("Je savais", sue: true)
                }
            } else {
                Button("Retourner la carte", action: retourner).boutonPrincipal()
            }
        }
        .padding(16)
    }

    private var recto: some View {
        Text(TexteFiche.insecable(carte.question))
            .font(.title2.bold())
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            .padding(20)
            .modifier(Fond())
            .contentShape(Rectangle())
            .onTapGesture(perform: retourner)
            .accessibilityAddTraits(.isHeader)
    }

    private var tour: AnyTransition {
        sansMouvement ? .identity : .asymmetric(insertion: .modifier(active: Tour(degres: -70), identity: Tour(degres: 0)), removal: .identity)
    }

    private func retourner() { withAnimation(.easeOut(duration: 0.22)) { retournee = true } }

    private func reponse(_ nom: String, sue: Bool) -> some View {
        Button { repondre(sue) } label: { Text(nom).fontWeight(.semibold).frame(maxWidth: .infinity) }
            .buttonStyle(.bordered)
            .controlSize(.large)
    }

    private struct Fond: ViewModifier {
        func body(content: Content) -> some View { content.background(Color.fondClair, in: RoundedRectangle(cornerRadius: 14)) }
    }

    private struct Tour: ViewModifier {
        let degres: Double
        func body(content: Content) -> some View {
            content.rotation3DEffect(.degrees(degres), axis: (x: 0, y: 1, z: 0)).opacity(degres == 0 ? 1 : 0.4)
        }
    }
}

/// Question en petit, réponse, source.
struct VersoDeCarte: View {
    let carte: Question

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(TexteFiche.insecable(carte.question)).foregroundStyle(Color.gris).accessibilityAddTraits(.isHeader)
            TexteDeFiche(texte: "\(carte.explication)\n\nSource : \(carte.source)")
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Une carte ouverte depuis la recherche.
struct PageCarte: View {
    @Environment(Tempo.self) private var tempo
    let id: Int

    private var carte: Question? { tempo.quiz.valeur?.first { $0.id == id } }

    var body: some View {
        ScrollView {
            if let carte {
                VersoDeCarte(carte: carte).padding(16)
            } else {
                Text("Cette carte n'existe plus.").foregroundStyle(Color.gris).padding(16)
            }
        }
        .background(Color.fond)
        .titre(carte?.theme ?? "Carte")
    }
}
