import SwiftUI
import TempoKit

/// Une question : les choix, puis la réponse expliquée et sa source. Avec une vidéo, les choix
/// n'apparaissent qu'à la fin de l'action. Sans choix, l'arbitre répond de tête et se corrige.
struct VueQuestion: View {
    let posee: QuestionPosee
    let derniere: Bool
    let avis: String?
    /// Juste ou non, et le choix donné.
    let repondre: (Bool, String?) -> Void
    let suivante: () -> Void

    @State private var choisi: String?
    @State private var montree = false
    @State private var poseeLe: Date?
    @State private var delai: String?
    @State private var panne = false

    private static let hautDePage = "haut"
    private static let reponse = "reponse"
    private var q: Question { posee.question }

    var body: some View {
        ScrollViewReader { page in
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    if let avis { Text(avis).font(.subheadline).foregroundStyle(Color.jauneTempo) }
                    Text(TexteFiche.insecable(q.question)).font(.title3.weight(.semibold)).accessibilityAddTraits(.isHeader).id(Self.hautDePage)
                    if q.estFilmee { video }
                    if !q.estOuverte, poseeLe != nil { choix }
                    if q.estOuverte, !montree { principal("Voir la réponse") { montree = true } }
                    if let delai { Text(delai).font(.subheadline).foregroundStyle(Color.gris) }
                    if montree { explication }
                }
                .padding(16)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .onChange(of: montree) {
                // la vidéo reste visible : c'est elle qui explique
                if !q.estFilmee { withAnimation { page.scrollTo(Self.reponse, anchor: .bottom) } }
            }
        }
        .onAppear { if !q.estFilmee { poser() } }
    }

    @ViewBuilder private var video: some View {
        if panne {
            Text("La vidéo ne se charge pas.").foregroundStyle(Color.rougeTempo)
            if let lien = q.lienYouTube { Link("L'ouvrir sur YouTube", destination: lien) }
        } else {
            VueVideo(question: q, expliquer: choisi != nil) { message in
                switch message {
                case .pret: break
                case .arret: poser()
                case .panne:
                    panne = true
                    poser()
                }
            }
        }
    }

    private var choix: some View {
        VStack(spacing: 8) {
            ForEach(posee.choix, id: \.self) { c in
                let bonne = choisi != nil && c == posee.bonne
                let fausse = c == choisi && c != posee.bonne
                Button { choisir(c) } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(c).foregroundStyle(choisi == nil || bonne || fausse ? .white : Color.gris)
                        if bonne { Text("Bonne réponse").font(.subheadline).foregroundStyle(Color.vertTempo) }
                        if fausse { Text("Votre réponse").font(.subheadline).foregroundStyle(Color.rougeTempo) }
                    }
                    .multilineTextAlignment(.leading)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 12)
                    .frame(maxWidth: .infinity, minHeight: 50, alignment: .leading)
                    .background(Color.fondClair, in: RoundedRectangle(cornerRadius: 10))
                    .overlay { RoundedRectangle(cornerRadius: 10).stroke(bonne ? Color.vertTempo : fausse ? Color.rougeTempo : .clear, lineWidth: 2) }
                }
                .buttonStyle(.plain)
                .disabled(choisi != nil)
            }
        }
    }

    @ViewBuilder private var explication: some View {
        TexteDeFiche(texte: "\(q.explication)\n\nSource : \(q.source)")
        Group {
            if q.estOuverte {
                HStack(spacing: 10) {
                    autoCorrection("Je ne l'avais pas", juste: false)
                    autoCorrection("Je l'avais", juste: true)
                }
            } else {
                principal(derniere ? "Voir le résultat" : "Question suivante", suivante)
            }
        }
        .id(Self.reponse)
    }

    private func principal(_ nom: String, _ action: @escaping () -> Void) -> some View {
        Button(nom, action: action).boutonPrincipal()
    }

    private func autoCorrection(_ nom: String, juste: Bool) -> some View {
        Button {
            repondre(juste, nil)
            suivante()
        } label: { Text(nom).fontWeight(.semibold).frame(maxWidth: .infinity) }
            .buttonStyle(.bordered)
            .controlSize(.large)
    }

    private func poser() { if poseeLe == nil { poseeLe = Date() } }

    private func choisir(_ c: String) {
        guard choisi == nil else { return }
        if q.estFilmee, !panne, let poseeLe { delai = Quiz.delai(depuis: poseeLe, faute: q.estFauteAJuger) }
        choisi = c
        montree = true
        let juste = c == posee.bonne
        repondre(juste, c)
        AccessibilityNotification.Announcement(juste ? "Bonne réponse" : "Mauvaise réponse. La bonne : \(posee.bonne ?? "")").post()
    }
}
