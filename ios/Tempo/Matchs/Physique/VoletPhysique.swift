import Charts
import SwiftUI
import TempoKit
import UniformTypeIdentifiers

/// Physique de l'arbitre, d'après le fichier Garmin. Sans lui, les quelques chiffres envoyés par la montre.
struct VoletPhysique: View {
    @Environment(Tempo.self) private var tempo
    let match: Match
    let donnees: DonneesMatch?
    let entete: EnteteMatch

    @State private var donnee: Donnee<AnalysePhysique>
    @State private var periode: Int?
    @State private var reglages = false
    @State private var choixFichier = false
    @State private var envoi = false
    @State private var erreur: String?

    init(match: Match, donnees: DonneesMatch?, entete: EnteteMatch) {
        (self.match, self.donnees, self.entete) = (match, donnees, entete)
        _donnee = State(initialValue: Donnee(.physique(match.id)))
    }

    var body: some View {
        List {
            entete
            Fraicheur(donnee: donnee)
            if let recue = donnee.valeur {
                if let physique = recue.physique { analyse(physique) } else { sansAnalyse(fichier: recue.fichier) }
            } else if donnee.erreur == nil {
                Attente()
            }
        }
        .listeTempo()
        .task(id: match.id) { await donnee.relire(tempo.api) }
        .refreshable { await donnee.relire(tempo.api) }
        .sheet(isPresented: $reglages) {
            if let physique = donnee.valeur?.physique { FeuilleReglages(match: match, physique: physique) { remplacer($0) } }
        }
        .fileImporter(isPresented: $choixFichier, allowedContentTypes: Self.formats) { resultat in
            Task { await envoyer(resultat) }
        }
    }

    // MARK: Fichier

    private static let formats = ["tcx", "gpx"].compactMap { UTType(filenameExtension: $0) } + [.xml]

    @ViewBuilder private func sansAnalyse(fichier: String?) -> some View {
        if let donnees { Lignes(lignes: donnees.physique) }
        if let fichier { Text("\(fichier) n'a aucun point pendant le match.").foregroundStyle(Color.jauneTempo).ligne(separateur: false) }
        Text("Pour la carte de chaleur et les courses : l'activité sur connect.garmin.com, puis « Exporter en TCX ».").foregroundStyle(Color.gris).ligne(separateur: false)
        boutonFichier(fichier == nil ? "Ajouter le fichier Garmin" : "Remplacer le fichier Garmin")
    }

    @ViewBuilder private func boutonFichier(_ nom: String) -> some View {
        Button(envoi ? "Calcul en cours" : nom) { choixFichier = true }.disabled(envoi).ligne(separateur: false)
        Erreur(message: erreur)
    }

    private func envoyer(_ resultat: Result<URL, any Error>) async {
        (envoi, erreur) = (true, nil)
        defer { envoi = false }
        do {
            let url = try resultat.get()
            let contenu = try await Self.lire(url)
            remplacer(try await tempo.api.envoyerTrace(contenu, nom: url.lastPathComponent, match: match.id))
        } catch {
            erreur = error.phrase
        }
    }

    /// Le fichier peut être dans iCloud ou une autre appli : sa lecture demande une autorisation, et ne bloque pas l'écran.
    private nonisolated static func lire(_ url: URL) async throws -> Data {
        let ouvert = url.startAccessingSecurityScopedResource()
        defer { if ouvert { url.stopAccessingSecurityScopedResource() } }
        return try Data(contentsOf: url)
    }

    private func remplacer(_ analyse: AnalysePhysique) {
        donnee.remplacer(analyse)
        periode = nil
    }

    // MARK: Analyse

    @ViewBuilder private func analyse(_ p: Physique) -> some View {
        Section { Tableau(physique: p).ligne(separateur: false) }
        Section {
            if p.parPeriode.count > 1 {
                Picker("Période affichée", selection: $periode) {
                    Text("Match").tag(Int?.none)
                    ForEach(Array(Physique.nomsCourts.prefix(p.parPeriode.count).enumerated()), id: \.offset) { i, nom in Text(nom).tag(Int?.some(i)) }
                }
                .pickerStyle(.segmented)
                .ligne(separateur: false)
            }
            CarteChaleur(positions: p.positions(periode: periode), terrain: p.terrain).ligne(separateur: false)
            HStack {
                Text(p.terrain.orientation).font(.subheadline).foregroundStyle(Color.gris)
                Spacer()
                Button("Ajuster") { reglages = true }.buttonStyle(.borderless)
            }
            .ligne(separateur: false)
        } header: { Titre("Carte de chaleur") }
        Section {
            CarteCourses(courses: p.courses(periode: periode), terrain: p.terrain).ligne(separateur: false)
            HStack(spacing: 16) {
                ForEach(Physique.Allure.allCases) { a in
                    HStack(spacing: 6) {
                        Rectangle().fill(Color.allure(a)).frame(width: 16, height: 3).accessibilityHidden(true)
                        Text("\(a.rawValue) km/h").font(.subheadline).foregroundStyle(Color.gris)
                    }
                }
            }
            .ligne(separateur: false)
        } header: { Titre("Courses rapides") }
        Section {
            Text("Mètres au-dessus de 15 km/h, par 5 minutes").font(.subheadline).foregroundStyle(Color.gris).ligne(separateur: false)
            Intensite(tranches: p.tranchesUtiles(minutesParPeriode: match.duree)).ligne(separateur: false)
        } header: { Titre("Intensité") }
        if !p.evenements.isEmpty {
            Section {
                CarteEvenements(evenements: p.evenements, terrain: p.terrain, match: match).ligne(separateur: false)
                Text("Où j'étais au moment de la saisie sur la montre").font(.subheadline).foregroundStyle(Color.gris).ligne(separateur: false)
            } header: { Titre("Buts et cartons") }
        }
        Section { boutonFichier("Remplacer le fichier Garmin") }
    }
}

/// Chiffres du match entier, puis de chaque période.
private struct Tableau: View {
    @Environment(\.dynamicTypeSize) private var tailleTexte
    let physique: Physique

    var body: some View {
        if tailleTexte.isAccessibilitySize {
            VStack(alignment: .leading, spacing: 12) {
                ForEach(physique.tableau) { l in
                    VStack(alignment: .leading) {
                        Text(l.nom).foregroundStyle(Color.gris)
                        Text(lecture(l)).fontWeight(.semibold)
                    }
                }
            }
        } else {
            Grid(alignment: .trailing, horizontalSpacing: 14, verticalSpacing: 9) {
                GridRow {
                    Text("").gridColumnAlignment(.leading)
                    ForEach(physique.titres, id: \.self) { Text($0).foregroundStyle(Color.gris) }
                }
                .accessibilityHidden(true)
                ForEach(physique.tableau) { l in
                    Divider().overlay(Color.trait)
                    GridRow {
                        Text(l.nom).foregroundStyle(Color.gris).frame(maxWidth: .infinity, alignment: .leading).accessibilityLabel("\(l.nom) : \(lecture(l))")
                        ForEach(Array(l.valeurs.enumerated()), id: \.offset) { _, v in Text(v).fontWeight(.semibold).monospacedDigit().accessibilityHidden(true) }
                    }
                }
            }
            .font(.subheadline)
        }
    }

    private func lecture(_ l: Physique.LigneTableau) -> String {
        guard l.valeurs.count > 1 else { return l.valeurs.first ?? "-" }
        return zip(physique.titres, l.valeurs).map { "\($0) \($1)" }.joined(separator: ", ")
    }
}

/// Mètres au-dessus de 15 km/h, par tranche de 5 minutes, une période après l'autre.
private struct Intensite: View {
    let tranches: [Physique.Tranche]

    private struct Barre: Identifiable {
        let id: Int
        /// Nil : espace entre deux périodes.
        let tranche: Physique.Tranche?
        /// Minute écrite dessous : au début de chaque période, puis toutes les trois barres.
        let minute: String?
    }

    private var barres: [Barre] {
        var liste: [Barre] = []
        var rang = 0
        for (i, t) in tranches.enumerated() {
            if i > 0, tranches[i - 1].periode != t.periode {
                liste.append(Barre(id: liste.count, tranche: nil, minute: nil))
                rang = 0
            }
            liste.append(Barre(id: liste.count, tranche: t, minute: rang % 3 == 0 ? "\(t.minute)'" : nil))
            rang += 1
        }
        return liste
    }

    var body: some View {
        let barres = barres
        let maximum = barres.max { ($0.tranche?.metres ?? 0) < ($1.tranche?.metres ?? 0) }
        Chart(barres) { b in
            BarMark(x: .value("Tranche", String(b.id)), y: .value("Mètres", b.tranche?.metres ?? 0), width: .ratio(0.8))
                .foregroundStyle(Color.orangeTempo)
                .annotation(position: .top) {
                    if let t = b.tranche, b.id == maximum?.id { Text("\(Int(t.metres)) m").font(.caption.weight(.semibold)) }
                }
                .accessibilityLabel(b.tranche.map { "\($0.minute) à \($0.minute + 5) minutes" } ?? "Mi-temps")
                .accessibilityValue("\(Int(b.tranche?.metres ?? 0)) mètres")
        }
        .chartXAxis {
            AxisMarks(values: barres.filter { $0.minute != nil }.map { String($0.id) }) { valeur in
                AxisValueLabel {
                    if let texte = valeur.as(String.self), let i = Int(texte), let minute = barres[sur: i]?.minute { Text(minute) }
                }
            }
        }
        .chartYAxis(.hidden)
        .frame(height: 160)
    }
}
