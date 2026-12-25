import SwiftUI
import TempoKit

/// Titre d'une partie de page, avec une action à droite.
struct Titre<Action: View>: View {
    let texte: String
    @ViewBuilder let action: Action

    init(_ texte: String, @ViewBuilder action: () -> Action) {
        self.texte = texte
        self.action = action()
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(texte)
                .font(.title3.bold())
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)
            Spacer()
            action.font(.body)
        }
        .textCase(nil)
        .padding(.top, 10)
        .listRowInsets(EdgeInsets(top: 6, leading: 16, bottom: 6, trailing: 16))
    }
}

extension Titre where Action == EmptyView {
    init(_ texte: String) { self.init(texte) { EmptyView() } }
}

/// Texte libre : un paragraphe par ligne.
struct Paragraphes: View {
    let texte: String

    private var lignes: [String] { texte.components(separatedBy: "\n").filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty } }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(Array(lignes.enumerated()), id: \.offset) { _, ligne in Text(ligne) }
        }
        .foregroundStyle(Color.texteDoux)
        .textSelection(.enabled)
    }
}

/// Lignes libellé et valeur.
struct Lignes: View {
    let lignes: [Ligne]

    var body: some View {
        ForEach(lignes) { l in
            LabeledContent {
                Text(l.valeur)
                    .fontWeight(.semibold)
                    .foregroundStyle(.white)
                    .monospacedDigit()
                    .multilineTextAlignment(.trailing)
            } label: {
                Text(l.nom).foregroundStyle(Color.gris)
            }
            .ligne()
        }
    }
}

/// Repère court à gauche, texte à droite. En très grand texte, l'un sous l'autre.
struct DeuxColonnes<Repere: View, Contenu: View>: View {
    @Environment(\.dynamicTypeSize) private var tailleTexte
    @ScaledMetric private var largeur: Double
    private let repere: Repere
    private let contenu: Contenu

    init(largeur: Double, @ViewBuilder repere: () -> Repere, @ViewBuilder contenu: () -> Contenu) {
        _largeur = ScaledMetric(wrappedValue: largeur)
        self.repere = repere()
        self.contenu = contenu()
    }

    var body: some View {
        if tailleTexte.isAccessibilitySize {
            VStack(alignment: .leading, spacing: 4) {
                repere
                contenu
            }
        } else {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                repere.frame(width: largeur, alignment: .leading)
                contenu.frame(maxWidth: .infinity, alignment: .leading)
            }
        }
    }
}

/// Markdown d'une fiche.
struct TexteDeFiche: View {
    let texte: String
    /// Phrases prêtes : seul ce que dit l'arbitre ressort.
    var phrases = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach(Array(TexteFiche.decouper(texte).enumerated()), id: \.offset) { _, bloc in vue(bloc) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .textSelection(.enabled)
    }

    @ViewBuilder
    private func vue(_ bloc: TexteFiche.Bloc) -> some View {
        switch bloc {
        case .paragraphe(let t):
            enrichi(t)
        case .provenance(let t):
            enrichi(t).font(.subheadline).foregroundStyle(Color.gris)
        case .liste(let elements, let numerotee):
            VStack(alignment: .leading, spacing: 8) {
                ForEach(Array(elements.enumerated()), id: \.offset) { i, element in
                    HStack(alignment: .firstTextBaseline, spacing: 10) {
                        Text(numerotee ? "\(i + 1)." : "•")
                            .foregroundStyle(Color.gris)
                            .monospacedDigit()
                            .accessibilityHidden(!numerotee)
                        enrichi(element)
                    }
                    .accessibilityElement(children: .combine)
                }
            }
        case .tableau(let titres, let lignes):
            VStack(alignment: .leading, spacing: 0) {
                ForEach(Array(lignes.enumerated()), id: \.offset) { _, ligne in
                    VStack(alignment: .leading, spacing: 3) {
                        ForEach(Array(ligne.enumerated()), id: \.offset) { j, cellule in
                            if j == 0 {
                                enrichi(cellule).fontWeight(.semibold).foregroundStyle(.white)
                            } else {
                                Text("\(titres[sur: j] ?? "") : ").foregroundStyle(Color.gris) + enrichi(cellule)
                            }
                        }
                    }
                    .padding(.vertical, 9)
                    .accessibilityElement(children: .combine)
                    Divider().overlay(Color.trait)
                }
            }
        }
    }

    private static func lien(_ texte: String, _ url: URL) -> AttributedString {
        var lien = AttributedString(texte)
        lien.link = url
        return lien
    }

    private func enrichi(_ texte: String) -> Text {
        TexteFiche.morceaux(texte).reduce(Text("")) { total, m in
            switch m.style {
            case .gras: return total + Text(m.texte).fontWeight(.semibold).foregroundStyle(.white)
            case .dite: return total + Text(m.texte).foregroundStyle(.white)
            case .lien(let url): return total + Text(Self.lien(m.texte, url))
            case .normal: return total + Text(m.texte).foregroundStyle(phrases ? Color.gris : Color.texteDoux)
            }
        }
    }
}
