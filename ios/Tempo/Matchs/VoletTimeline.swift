import SwiftUI
import TempoKit

/// Timeline : les minutes sur un trait vertical, l'équipe à domicile à gauche, l'équipe à l'extérieur
/// à droite, les fins de période au milieu. Toucher un événement ouvre sa correction.
struct VoletTimeline: View {
    @Environment(Tempo.self) private var tempo
    @Environment(\.dynamicTypeSize) private var tailleTexte
    let modele: ModeleMatch
    let detail: DetailMatch
    let entete: EnteteMatch

    @State private var saisie: Correction?
    @State private var annulation = false
    @State private var erreur: String?

    /// Événement ouvert, ou nouveau si `id` est nul.
    private struct Correction: Identifiable {
        let id: Int
        let evenement: SaisieEvenement
    }

    private var m: Match { detail.match }
    private var equipes: [String] { [m.equipeDom, m.equipeExt] }

    var body: some View {
        List {
            entete
            if let cr = detail.compteRendu { evenements(cr) }
        }
        .listeTempo()
        .sheet(item: $saisie) { c in
            FeuilleEvenement(saisie: c.evenement, nouveau: c.id == 0, equipes: equipes) { e in
                appliquer(c.id == 0 ? try await tempo.api.ajouter(e, match: m.id) : try await tempo.api.corriger(c.id, e, match: m.id))
            } supprimer: {
                appliquer(try await tempo.api.supprimer(evenement: c.id, match: m.id))
            }
        }
    }

    @ViewBuilder private func evenements(_ compteRendu: CompteRendu) -> some View {
        if let ecart = Timeline.ecart(lignes: compteRendu.timeline, match: m, score: detail.score) {
            Text(ecart).font(.subheadline).foregroundStyle(Color.jauneTempo).ligne(separateur: false)
        }
        if compteRendu.timeline.isEmpty { Vide(texte: "Aucun événement.") }
        ForEach(Array(compteRendu.timeline.enumerated()), id: \.offset) { i, l in
            ligne(l, derniere: i == compteRendu.timeline.count - 1)
                .listRowInsets(EdgeInsets(top: 0, leading: 12, bottom: 0, trailing: 12))
                .ligne(separateur: false)
        }
        Group {
            Button("Ajouter un événement") { saisie = Correction(id: 0, evenement: SaisieEvenement()) }.fontWeight(.semibold)
            if compteRendu.corrige {
                Button("Annuler mes corrections") { annulation = true }
                    .confirmationDialog("Annuler toutes vos corrections et revenir à la timeline d'origine ?", isPresented: $annulation, titleVisibility: .visible) {
                        Button("Annuler mes corrections", role: .destructive) { retablir() }
                        Button("Garder", role: .cancel) {}
                    }
            }
            Text("Touchez un événement pour le corriger.").font(.subheadline).foregroundStyle(Color.gris)
        }
        .ligne(separateur: false)
        Erreur(message: erreur)
    }

    private func appliquer(_ nouveau: DetailMatch) {
        erreur = nil
        modele.remplacer(nouveau)
        // le score de la liste suit les buts
        Task { await tempo.matchs.relire(tempo.api) }
    }

    private func retablir() {
        Task {
            do { appliquer(try await tempo.api.retablirTimeline(m.id)) } catch { erreur = error.phrase }
        }
    }

    // MARK: Lignes

    @ViewBuilder private func ligne(_ l: LigneTimeline, derniere: Bool) -> some View {
        if l.seCorrige, let id = l.id {
            Button { saisie = Correction(id: id, evenement: SaisieEvenement(l)) } label: {
                Group { if tailleTexte.isAccessibilitySize { enColonne(l) } else { deChaqueCote(l) } }.contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(l.description(equipes: equipes))
            .accessibilityHint("Corrige l'événement")
        } else {
            periode(l, derniere: derniere)
        }
    }

    private func deChaqueCote(_ l: LigneTimeline) -> some View {
        HStack(spacing: 0) {
            // un côté vide garde sa place, la minute reste au milieu
            ZStack { if l.eq == 0 { evenement(l, aGauche: true) } }.frame(maxWidth: .infinity, alignment: .trailing)
            Text(l.min)
                .monospacedDigit()
                .foregroundStyle(Color.texteDoux)
                .padding(.vertical, 3)
                .background(Color.fond)
                .frame(minWidth: 68)
            ZStack { if l.eq == 1 { evenement(l, aGauche: false) } }.frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 4)
        .frame(minHeight: 48)
        .background { trait }
    }

    /// En très grand texte, une ligne sous l'autre, avec le nom de l'équipe.
    private func enColonne(_ l: LigneTimeline) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(l.min) \(equipes[sur: l.eq ?? -1] ?? "")").foregroundStyle(Color.gris)
            evenement(l, aGauche: false)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 8)
    }

    private var trait: some View { Rectangle().fill(Color.fondBouton).frame(width: 2) }

    @ViewBuilder private func evenement(_ l: LigneTimeline, aGauche: Bool) -> some View {
        let couleur = Color.texteEquipe(m.couleur(l.eq ?? 0))
        let numero = l.num.map { "n° \($0)" }
        switch l.type {
        case .but:
            VStack(alignment: aGauche ? .trailing : .leading, spacing: 0) {
                if let score = l.score { Text(score.replacingOccurrences(of: "-", with: " - ")).font(.title3.bold()).monospacedDigit().foregroundStyle(couleur) }
                Text(["But", numero].compactMap { $0 }.joined(separator: " "))
                    .font(l.score == nil ? .body.bold() : .subheadline)
                    .foregroundStyle(l.score == nil ? couleur : Color.gris)
            }
        case .remplacement:
            Text(l.mouvements.isEmpty ? "Changement" : l.mouvements).font(.subheadline).foregroundStyle(Color.gris)
        default:
            HStack(alignment: .top, spacing: 10) {
                if !aGauche { carton(l) }
                VStack(alignment: aGauche ? .trailing : .leading, spacing: 1) {
                    Text(numero ?? "n° inconnu").fontWeight(.semibold)
                    if let precision = l.precision, !precision.isEmpty {
                        Text(precision).font(.subheadline).foregroundStyle(Color.gris).multilineTextAlignment(aGauche ? .trailing : .leading)
                    }
                }
                if aGauche { carton(l) }
            }
        }
    }

    @ViewBuilder private func carton(_ l: LigneTimeline) -> some View {
        if let c = l.couleur { RoundedRectangle(cornerRadius: 2).fill(Color.carton(c)).frame(width: 13, height: 18).padding(.top, 2) }
    }

    private func periode(_ l: LigneTimeline, derniere: Bool) -> some View {
        VStack(spacing: 2) {
            Text(l.type == .fin ? l.titrePeriode(derniere: derniere) : l.texte.replacingOccurrences(of: " · ", with: ", ")).fontWeight(.semibold)
            if l.type == .fin, !l.detailsPeriode.isEmpty { Text(l.detailsPeriode).font(.subheadline).foregroundStyle(Color.gris) }
        }
        .multilineTextAlignment(.center)
        .padding(.vertical, 8)
        .padding(.horizontal, 18)
        .background(Color.fondClair, in: RoundedRectangle(cornerRadius: 8))
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity)
        .background { if !derniere, !tailleTexte.isAccessibilitySize { trait } }
        .accessibilityElement(children: .combine)
    }
}

/// Saisie d'un événement oublié, ou correction.
private struct FeuilleEvenement: View {
    @State var saisie: SaisieEvenement
    let nouveau: Bool
    let equipes: [String]
    let enregistrer: @MainActor (SaisieEvenement) async throws -> Void
    let supprimer: @MainActor () async throws -> Void

    var body: some View {
        Feuille(titre: nouveau ? "Ajouter un événement" : saisie.titre, possible: saisie.manque == nil, enregistrer: { try await enregistrer(saisie) }) {
            Section {
                if nouveau {
                    Picker("Type", selection: $saisie.type) { ForEach(SaisieEvenement.types, id: \.type) { Text($0.nom).tag($0.type) } }
                }
                Picker("Équipe", selection: $saisie.equipe) {
                    ForEach(Array(equipes.enumerated()), id: \.offset) { i, nom in Text(nom).tag(Int?.some(i)) }
                }
                .pickerStyle(.segmented)
                if saisie.type == .carton {
                    Picker("Couleur", selection: Binding(get: { saisie.carton }, set: { (saisie.carton, saisie.motif) = ($0, nil) })) {
                        ForEach(Carton.allCases) { Text($0.nom).tag($0) }
                    }
                    .pickerStyle(.segmented)
                }
            }
            .listRowBackground(Color.fondClair)
            Section {
                nombre("Minute", $saisie.minute)
                nombre("Temps additionnel", $saisie.ajoutees, invite: "+")
                nombre(saisie.type == .remplacement ? "Sort" : "Numéro", $saisie.numero)
                if saisie.type == .remplacement { nombre("Entre", $saisie.entrant) }
                if saisie.type == .carton, saisie.carton != .blanc {
                    Picker("Motif", selection: $saisie.motif) {
                        Text("Non noté").tag(String?.none)
                        ForEach(Regles.motifs(pour: saisie.carton)) { Text($0.nom).tag(String?.some($0.code)) }
                    }
                    .pickerStyle(.navigationLink)
                }
            } footer: {
                Text(saisie.manque ?? "Le temps additionnel se note 45 et 2, ou 90 et 3.")
            }
            .listRowBackground(Color.fondClair)
            if !nouveau { BoutonSupprimer(question: "Supprimer cet événement ?", action: supprimer) }
        }
    }

    private func nombre(_ nom: String, _ texte: Binding<String>, invite: String = "?") -> some View {
        LabeledContent(nom) {
            TextField(nom, text: texte, prompt: Text(invite)).keyboardType(.numberPad).multilineTextAlignment(.trailing).monospacedDigit()
        }
    }
}
