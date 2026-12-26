import SwiftUI
import TempoKit

/// Résultats de la recherche dans toute la formation : cartes, fautes, lois, placements et phrases.
struct PageRecherche: View {
    @Environment(Tempo.self) private var tempo
    let demande: String

    @State private var parties: [Recherche.Partie]?
    @State private var depliees: Set<String> = []

    private static let debut = 8 // résultats montrés d'abord, par partie

    private var questions: [Question] { tempo.quiz.valeur ?? [] }
    private var fiches: [Fiche] { tempo.fiches.valeur ?? [] }

    var body: some View {
        List {
            Fraicheur(donnee: tempo.quiz)
            if let parties {
                if parties.isEmpty { Vide(texte: "Rien sur « \(demande) ». Essayez un seul mot.") }
                ForEach(parties, content: section)
            }
        }
        .listeTempo()
        .tenirAJour { [tempo] in await tempo.relireLaFormation() }
        .task(id: [demande, "\(questions.count)", "\(fiches.count)"]) { await chercher() }
    }

    /// Attend la fin de la frappe, puis cherche hors de l'écran : la saisie reste fluide.
    private func chercher() async {
        do { try await Task.sleep(for: .milliseconds(150)) } catch { return }
        let (mots, toutes, lues) = (demande, questions, fiches)
        let trouvees = await Task.detached { Recherche.partout(mots, questions: toutes, fiches: lues) }.value
        guard !Task.isCancelled else { return }
        (parties, depliees) = (trouvees, [])
    }

    private func section(_ partie: Recherche.Partie) -> some View {
        let nombre = partie.trouvees.count
        let montrees = depliees.contains(partie.id) ? nombre : min(nombre, Self.debut)
        return Section {
            ForEach(partie.trouvees.prefix(montrees)) { t in
                NavigationLink(value: partie.cartes ? Page.carte(t.id) : Page.fiche(t.id)) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(t.fiche.titre)
                        ForEach(Array(t.extraits.enumerated()), id: \.offset) { _, texte in extrait(texte) }
                    }
                }
                .ligne()
            }
            if montrees < nombre { Button("Voir les \(nombre - montrees) autres") { depliees.insert(partie.id) }.ligne(separateur: false) }
        } header: { Titre("\(partie.nom) (\(nombre))") }
    }

    /// Mots cherchés en jaune dans l'extrait.
    private func extrait(_ texte: String) -> some View {
        Recherche.reperer(demande, dans: texte)
            .reduce(Text("")) { $0 + Text($1.texte).foregroundStyle($1.trouve ? Color.jauneTempo : Color.gris) }
            .font(.subheadline)
            .lineLimit(3)
    }
}
