import SwiftUI
import TempoKit

/// Un thème sur toute la saison : ses critères de la grille, exercices, conseils, puis les constats.
struct PageTheme: View {
    @Environment(Tempo.self) private var tempo
    let cle: String

    @State private var critere: Critere?
    @State private var saisie: SaisieConseil?
    @State private var erreur: String?

    private var suivi: Suivi { tempo.suivi.valeur ?? Suivi() }

    /// Conseil ouvert, ou nouveau si `conseil` est nul.
    private struct SaisieConseil: Identifiable {
        let type: TypeConseil
        let conseil: Conseil?
        var id: String { "\(type.rawValue)-\(conseil?.id ?? 0)" }
    }

    var body: some View {
        List {
            Fraicheur(donnee: tempo.suivi)
            Erreur(message: erreur)
            GrilleParNiveau(criteres: Regles.criteres.filter { $0.theme == cle }, niveaux: suivi.niveaux) { critere = $0 }
            section("À travailler", .exercice)
            section("Conseils", .conseil)
            constats
            section("Hors match", .constat)
        }
        .listeTempo()
        .titre(Regles.theme(cle)?.nom ?? "Thème")
        .refreshable { await tempo.suivi.relire(tempo.api) }
        .tenirAJour { await tempo.suivi.relire(tempo.api) }
        .sheet(item: $critere) { FeuilleHistorique(critere: $0, versTheme: false) }
        .sheet(item: $saisie) { feuille($0) }
    }

    private func section(_ titre: String, _ type: TypeConseil) -> some View {
        let siens = suivi.conseils.filter { $0.theme == cle && $0.type == type }
        return Section {
            if siens.isEmpty { Vide(texte: "Rien pour l'instant.") }
            ForEach(siens) { c in
                HStack(alignment: .firstTextBaseline, spacing: 12) {
                    if type == .exercice {
                        Button { cocher(c) } label: { Image(systemName: c.fait ? "checkmark.circle.fill" : "circle").font(.title3) }
                            .accessibilityLabel("Intégré : \(c.texte)")
                            .accessibilityValue(c.fait ? "oui" : "non")
                    }
                    Button { saisie = SaisieConseil(type: type, conseil: c) } label: {
                        Text(c.texte)
                            .strikethrough(c.fait)
                            .foregroundStyle(c.fait ? Color.gris : Color.texteDoux)
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .accessibilityHint("Modifie le texte")
                }
                .buttonStyle(.borderless)
                .ligne()
            }
        } header: {
            Titre(titre) { Button("Ajouter") { saisie = SaisieConseil(type: type, conseil: nil) }.buttonStyle(.borderless).accessibilityLabel("Ajouter, \(titre)") }
        }
    }

    @ViewBuilder private var constats: some View {
        let siens = suivi.constats(theme: cle, matchs: tempo.matchs.valeur ?? [])
        if !siens.isEmpty {
            Section {
                ForEach(siens) { c in
                    NavigationLink(value: Page.match(c.match.id, volet: .debrief)) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(c.match.affiche).fontWeight(.semibold)
                            Text(c.match.quand?.court ?? c.match.date).font(.subheadline).foregroundStyle(Color.gris)
                            TexteConstat(constat: c.constat)
                        }
                    }
                    .ligne()
                }
            } header: { Titre("Vos anciens constats") }
        }
    }

    private func cocher(_ c: Conseil) {
        erreur = nil
        Task {
            do {
                try await tempo.api.modifierConseil(c.id, fait: !c.fait)
                await relire()
            } catch {
                erreur = error.phrase
            }
        }
    }

    /// Un exercice change aussi les priorités du prochain match.
    private func relire() async {
        await tempo.suivi.relire(tempo.api)
        await tempo.progres.relire(tempo.api)
    }

    private func feuille(_ s: SaisieConseil) -> some View {
        let (titre, invite) = switch s.type {
        case .exercice: ("Exercice", "Un réflexe ou un exercice à intégrer")
        case .conseil: ("Conseil", "Un principe à garder en tête")
        case .constat: ("Hors match", "Entraînement, formation, retour d'une commission")
        }
        return FeuilleTexte(titre: titre, texte: s.conseil?.texte ?? "", invite: invite, enregistrer: { texte in
            if let c = s.conseil { try await tempo.api.modifierConseil(c.id, texte: texte) } else { try await tempo.api.ajouterConseil(theme: cle, type: s.type, texte: texte) }
            await relire()
        }, supprimer: s.conseil.map { c in
            {
                try await tempo.api.supprimerConseil(c.id)
                await relire()
            }
        })
        .presentationDetents([.medium, .large])
    }
}
