import SwiftUI
import TempoKit

/// Accueil : une fiche d'arbitre, renouvelée toutes les dix minutes, puis ce qui arrive, match et échéances dans l'ordre.
struct PageAccueil: View {
    @Environment(Tempo.self) private var tempo
    /// Demandée avec « Une autre » : elle reste jusqu'au changement suivant.
    @State private var choisie: FicheArbitre?
    @State private var maintenant = Date()
    @State private var saisie: SaisieEcheance?
    @State private var nouveau = false
    @State private var pages: [Page] = []

    private var accueil: Accueil? { tempo.accueil.valeur }
    /// Choisie dans les fiches déjà reçues : elle change aussi sans réseau.
    private var fiche: FicheArbitre? { choisie ?? FicheArbitre.duMoment(dans: tempo.fiches.valeur ?? [], a: maintenant) ?? accueil?.fiche }

    var body: some View {
        NavigationStack(path: $pages) {
            List {
                entete
                BandeauDemo()
                Fraicheur(donnee: tempo.accueil)
                if let accueil {
                    if let fiche { ficheArbitre(fiche) }
                    aVenir(accueil)
                } else if tempo.accueil.erreur == nil {
                    Attente()
                }
            }
            .listeTempo()
            .toolbar(.hidden, for: .navigationBar)
            .refreshable { await tempo.accueil.relire(tempo.api) }
            .tenirAJour {
                await tempo.accueil.relire(tempo.api)
                await tempo.fiches.relire(tempo.api)
            }
            .tenirAJour { await suivreLHeure() }
            .onChange(of: FicheArbitre.periode(maintenant)) { choisie = nil }
            .navigationDestination(for: Page.self) { $0.vue }
            .sheet(item: $saisie) { FeuilleEcheance(saisie: $0) }
            .sheet(isPresented: $nouveau) { FormulaireMatch { pages = [.match($0, volet: nil)] } }
        }
    }

    private var entete: some View {
        HStack(alignment: .center, spacing: 14) {
            Logo(taille: 56)
            VStack(alignment: .leading, spacing: 2) {
                Text(accueil?.bonjour ?? "Tempo")
                    .font(.title.bold())
                    .minimumScaleFactor(0.7)
                    .accessibilityAddTraits(.isHeader)
                Text(DateMatch(String(DateMatch.texte(de: Date()).prefix(10)))?.longue ?? "")
                    .font(.subheadline)
                    .foregroundStyle(Color.gris)
            }
            Spacer(minLength: 0)
            Button { pages = [.reglages] } label: { Image(systemName: "gearshape").font(.title3).frame(minWidth: 44, minHeight: 44) }
                .buttonStyle(.borderless)
                .accessibilityLabel("Réglages")
        }
        .padding(.vertical, 8)
        .ligne(separateur: false)
    }

    // MARK: Fiche d'arbitre

    /// L'attente s'arrête quand l'appli passe à l'arrière-plan, et repart à son retour.
    private func suivreLHeure() async {
        while !Task.isCancelled {
            maintenant = Date()
            try? await Task.sleep(for: .seconds(max(1, FicheArbitre.prochainChangement(apres: maintenant).timeIntervalSinceNow)))
        }
    }

    private func ficheArbitre(_ f: FicheArbitre) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(f.titre).font(.largeTitle.bold()).foregroundStyle(Color.jauneTempo).accessibilityAddTraits(.isHeader)
            TexteDeFiche(texte: f.texte).font(.title3)
            HStack {
                Text("Fiche \(f.numero) sur \(f.total)").font(.subheadline).foregroundStyle(Color.gris).monospacedDigit()
                Spacer()
                if f.total > 1 {
                    Button("Une autre") { choisie = f.suivante(dans: tempo.fiches.valeur ?? []) ?? f }.buttonStyle(.borderless)
                }
            }
        }
        .padding(.bottom, 6)
        .ligne()
    }

    // MARK: À venir

    @ViewBuilder private func aVenir(_ accueil: Accueil) -> some View {
        if accueil.match == nil {
            Vide(texte: "Aucun match prévu.")
            Button("Ajouter un match") { nouveau = true }.ligne(separateur: false)
        }
        ForEach(accueil.aVenir()) { element in
            switch element {
            case .match(let m): rencontre(m)
            case .echeance(let e): echeance(e)
            }
        }
        Button("Ajouter une échéance") { saisie = SaisieEcheance() }.ligne(separateur: false)
    }

    private func rencontre(_ m: Match) -> some View {
        AvecRestant(quand: m.quand, enAvant: true) {
            VStack(alignment: .leading, spacing: 4) {
                Button { pages = [.match(m.id, volet: nil)] } label: {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(m.affiche).font(.title3.weight(.semibold)).foregroundStyle(.white)
                        Group {
                            Text(m.quand?.longue ?? m.date)
                            Text([m.stade, Regles.categories[sur: m.categorie] ?? "", (Regles.roles[sur: m.role] ?? "").lowercased()].filter { !$0.isEmpty }.joined(separator: ", "))
                        }
                        .font(.subheadline)
                        .foregroundStyle(Color.gris)
                    }
                    .multilineTextAlignment(.leading)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityHint("Ouvre le match")
                Button("Préparer") { tempo.onglet = .preparer }.fontWeight(.semibold).frame(minHeight: 44).buttonStyle(.borderless)
            }
        }
        .ligne(separateur: false)
    }

    private func echeance(_ e: Echeance) -> some View {
        Button { saisie = SaisieEcheance(e) } label: {
            AvecRestant(quand: e.quand) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(e.titre).foregroundStyle(.white)
                    Text(e.quand?.court ?? e.date).font(.subheadline).foregroundStyle(Color.gris)
                }
                .multilineTextAlignment(.leading)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityHint("Modifie l'échéance")
        .ligne(separateur: false)
    }
}

/// Jours restants à gauche, ce qui arrive à droite.
private struct AvecRestant<Contenu: View>: View {
    let quand: DateMatch?
    /// Le match se remarque avant les échéances.
    var enAvant = false
    @ViewBuilder let contenu: Contenu

    var body: some View {
        DeuxColonnes(largeur: 72) { restant.accessibilityLabel(quand?.echeance() ?? "") } contenu: { contenu }
    }

    private var restant: Text {
        let jours = quand?.joursAvant() ?? 0
        let couleur = enAvant ? Color.jauneTempo : Color.gris
        guard jours > 0 else { return Text("auj.").font(.subheadline).foregroundStyle(couleur) }
        return Text(String(jours)).font(enAvant ? .largeTitle : .title2).fontWeight(.semibold).monospacedDigit().foregroundStyle(enAvant ? couleur : .white)
            + Text(" j").font(.subheadline).foregroundStyle(couleur)
    }
}

/// Échéance en cours de saisie. `id` nul : nouvelle.
struct SaisieEcheance: Identifiable {
    var id = 0
    var date = Date()
    var titre = ""

    init() {}
    init(_ e: Echeance) { (id, date, titre) = (e.id, e.quand?.date() ?? Date(), e.titre) }
}

private struct FeuilleEcheance: View {
    @Environment(Tempo.self) private var tempo
    @State var saisie: SaisieEcheance

    private var titre: String { saisie.titre.trimmingCharacters(in: .whitespaces) }

    var body: some View {
        Feuille(titre: saisie.id == 0 ? "Nouvelle échéance" : "Échéance", possible: !titre.isEmpty, enregistrer: enregistrer) {
            Section {
                TextField("Examen, date limite", text: $saisie.titre, axis: .vertical)
                DatePicker("Date", selection: $saisie.date, displayedComponents: .date)
            }
            .listRowBackground(Color.fondClair)
            if saisie.id != 0 {
                BoutonSupprimer(question: "Supprimer cette échéance ?") {
                    try await tempo.api.supprimerEcheance(saisie.id)
                    await tempo.accueil.relire(tempo.api)
                }
            }
        }
        .presentationDetents([.medium, .large])
    }

    private func enregistrer() async throws {
        if saisie.id == 0 {
            try await tempo.api.ajouterEcheance(date: saisie.date, titre: titre)
        } else {
            try await tempo.api.modifierEcheance(saisie.id, date: saisie.date, titre: titre)
        }
        await tempo.accueil.relire(tempo.api)
    }
}
