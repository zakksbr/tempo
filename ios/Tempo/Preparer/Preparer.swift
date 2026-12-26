import SwiftUI
import TempoKit

/// Match : ce qu'il faut avant le prochain. Les heures suivent le coup d'envoi, la checklist repart de
/// zéro à chaque match. Physique : échauffements et séances d'entraînement.
struct Preparer: View {
    @Environment(Tempo.self) private var tempo
    @State private var partie = Partie.match
    @State private var pages: [Page] = []
    @State private var cochees: [String] = []
    @State private var enAttente = false
    @State private var gestes = 0
    @State private var erreur: String?
    @State private var correction: Fiche?
    @State private var nouveau = false

    private enum Partie: String, CaseIterable { case match = "Match", physique = "Physique" }

    private static let titreChecklist = "Checklist"
    private static let titreDeroule = "Le déroulé"

    private var m: Match? { tempo.matchs.valeur?.prochain?.match }
    private var siennes: [Fiche] { (tempo.fiches.valeur ?? []).filter { $0.rubrique == .avant } }

    var body: some View {
        NavigationStack(path: $pages) {
            List {
                Picker("Préparer", selection: $partie) {
                    ForEach(Partie.allCases, id: \.self) { Text($0.rawValue) }
                }
                .pickerStyle(.segmented)
                .ligne(separateur: false)
                BandeauDemo()
                if tempo.fiches.valeur == nil {
                    if tempo.fiches.erreur == nil { Attente() } else { Fraicheur(donnee: tempo.fiches) }
                }
                switch partie {
                case .match: avantMatch
                case .physique: physique
                }
            }
            .listeTempo()
            .titre("Préparer")
            .refreshable { await relire() }
            .tenirAJour { await relire() }
            .task(id: m?.id) { await lireLaChecklist() }
            .navigationDestination(for: Page.self) { $0.vue }
            .sheet(item: $correction) { FeuilleFiche(fiche: $0) }
            .sheet(isPresented: $nouveau) { FormulaireMatch { pages = [.match($0, volet: nil)] } }
        }
    }

    private func relire() async {
        async let a: Void = tempo.matchs.relire(tempo.api)
        async let b: Void = tempo.fiches.relire(tempo.api)
        async let c: Void = tempo.progres.relire(tempo.api)
        _ = await (a, b, c)
        await lireLaChecklist()
    }

    @ViewBuilder private var avantMatch: some View {
        Fraicheur(donnee: tempo.matchs)
        prochainMatch
        enTete
        if let fiche = siennes.first(where: { $0.titre == Self.titreChecklist }) { checklist(fiche) }
        if let fiche = siennes.first(where: { $0.titre == Self.titreDeroule }) { deroule(fiche) }
        autres
    }

    @ViewBuilder private var physique: some View {
        if let toutes = tempo.fiches.valeur {
            ListeFiches(fiches: toutes.filter { $0.rubrique == .physique || ($0.rubrique == .avant && $0.titre == Programme.echauffement) })
        }
    }

    @ViewBuilder private var prochainMatch: some View {
        if let m {
            NavigationLink(value: Page.match(m.id, volet: nil)) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(m.affiche).font(.title3.weight(.semibold))
                    Text([m.quand?.longue ?? m.date, m.stade].filter { !$0.isEmpty }.joined(separator: ", ")).font(.subheadline).foregroundStyle(Color.gris)
                }
            }
            .ligne()
        } else if tempo.matchs.valeur != nil {
            Vide(texte: "Pas de match à venir.")
            Button("Ajouter un match") { nouveau = true }.ligne(separateur: false)
        }
    }

    /// Une ligne par critère à travailler : ce qu'il faut essayer, sinon pourquoi.
    @ViewBuilder private var enTete: some View {
        if let priorites = tempo.progres.valeur?.priorites, !priorites.isEmpty {
            Section {
                ForEach(priorites) { p in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(p.nom).fontWeight(.semibold)
                        Text(p.enTete).foregroundStyle(Color.texteDoux)
                    }
                    .accessibilityElement(children: .combine)
                    .ligne()
                }
            } header: { Titre("À garder en tête") }
        }
    }

    // MARK: Checklist

    private func checklist(_ fiche: Fiche) -> some View {
        let etapes = fiche.etapes
        let faites = etapes.filter(cochees.contains).count
        return Section {
            Text(m == nil ? "Elle se coche dès qu'un match est prévu." : "\(faites) sur \(etapes.count)").font(.subheadline).foregroundStyle(Color.gris).monospacedDigit().ligne(separateur: false)
            if enAttente { Text("Gardé sur l'iPhone, envoyé dès que le serveur répond.").font(.subheadline).foregroundStyle(Color.jauneTempo).ligne(separateur: false) }
            Erreur(message: erreur)
            ForEach(etapes, id: \.self) { etape in
                let fait = cochees.contains(etape)
                Button { cocher(etape, !fait) } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 12) {
                        Image(systemName: fait ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(fait || m != nil ? Color.orangeTempo : Color.gris)
                        Text(etape).strikethrough(fait).foregroundStyle(fait ? Color.gris : Color.texteDoux).multilineTextAlignment(.leading)
                        Spacer(minLength: 0)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .disabled(m == nil)
                .accessibilityLabel(etape)
                .accessibilityAddTraits(fait ? .isSelected : [])
                .accessibilityValue(fait ? "fait" : "à faire")
                .ligne()
            }
        } header: { titreCorrigeable(fiche) }
    }

    private func lireLaChecklist() async {
        guard let id = m?.id else {
            (cochees, enAttente) = ([], false)
            return
        }
        cochees = await tempo.api.preparationGardee(id)
        do {
            let liste = try await tempo.api.preparation(id)
            guard id == m?.id else { return }
            (cochees, enAttente) = (liste, false)
        } catch {
            // sans réseau, la page le dit déjà ; restent les gestes qui attendent
            enAttente = await tempo.api.checklistEnAttente(id)
        }
    }

    /// Cochée tout de suite à l'écran. Sans réseau, le geste est gardé et part plus tard.
    private func cocher(_ etape: String, _ fait: Bool) {
        guard let id = m?.id else { return }
        erreur = nil
        gestes += 1
        let geste = gestes
        cochees.removeAll { $0 == etape }
        if fait { cochees.append(etape) }
        Task {
            do {
                let r = try await tempo.api.cocher(etape, fait: fait, match: id)
                enAttente = !r.envoye
                // une relecture partie avant le geste a pu l'effacer de l'écran
                if geste == gestes, id == m?.id { cochees = r.etapes }
            } catch {
                erreur = "Pas enregistré : \(error.phrase)"
                cochees = await tempo.api.preparationGardee(id)
            }
        }
    }

    // MARK: Déroulé

    private func deroule(_ fiche: Fiche) -> some View {
        Section {
            ForEach(Array(fiche.etapes.enumerated()), id: \.offset) { _, ligne in
                let etape = Etape(ligne, coupEnvoi: m?.quand?.heure)
                DeuxColonnes(largeur: 92) {
                    Text(etape.quand).fontWeight(.semibold).monospacedDigit()
                } contenu: {
                    Text(etape.quoi).foregroundStyle(Color.texteDoux)
                }
                .accessibilityElement(children: .combine)
                .ligne()
            }
        } header: { titreCorrigeable(fiche) }
    }

    private func titreCorrigeable(_ fiche: Fiche) -> some View {
        Titre(fiche.titre) { Button("Modifier") { correction = fiche }.buttonStyle(.borderless).accessibilityLabel("Modifier, \(fiche.titre)") }
    }

    @ViewBuilder private var autres: some View {
        let fiches = siennes.filter { $0.titre != Self.titreChecklist && $0.titre != Self.titreDeroule }
        if !fiches.isEmpty {
            Section {
                ForEach(fiches) { f in NavigationLink(value: Page.fiche(f.id)) { Text(f.titre) }.ligne() }
            } header: { Titre("À relire") }
        }
    }
}
