import SwiftUI
import TempoKit

enum VoletMatch: String, Hashable { case resume = "Résumé", timeline = "Timeline", physique = "Physique", debrief = "Débrief" }

/// Page d'un match. À venir : sa fiche. Terminé : résumé, timeline, physique et débrief.
struct PageMatch: View {
    @Environment(Tempo.self) private var tempo
    @Environment(\.dismiss) private var fermer
    @Environment(\.scenePhase) private var phase
    @State private var modele: ModeleMatch
    @State private var volet: VoletMatch
    @State private var modification = false

    init(id: Int, voletDemande: VoletMatch?) {
        _modele = State(initialValue: ModeleMatch(id: id))
        _volet = State(initialValue: voletDemande ?? .timeline)
    }

    var body: some View {
        // conteneur stable : la lecture en cours survit au remplacement de la page d'attente
        ZStack {
            if let detail = modele.detail {
                contenu(detail, EnteteMatch(donnee: modele.donnee, detail: detail, volets: volets(detail), volet: $volet))
            } else {
                List {
                    Fraicheur(donnee: modele.donnee)
                    if modele.donnee.erreur == nil { Attente() }
                }
                .listeTempo()
            }
        }
        .titre("Match")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button("Modifier") { modification = true }.disabled(modele.detail == nil)
            }
        }
        .refreshable { await modele.relire(tempo) }
        .tenirAJour { await modele.relire(tempo) }
        .onDisappear { modele.finirLaSaisie() }
        .onChange(of: phase) { if phase != .active { modele.finirLaSaisie() } }
        .sheet(isPresented: $modification) {
            if let m = modele.detail?.match {
                FormulaireMatch(m) { _ in Task { await modele.relire(tempo) } }
            }
        }
    }

    @ViewBuilder private func contenu(_ detail: DetailMatch, _ entete: EnteteMatch) -> some View {
        switch entete.choisi {
        case .timeline: VoletTimeline(modele: modele, detail: detail, entete: entete)
        case .physique: VoletPhysique(match: detail.match, donnees: detail.compteRendu?.donnees, entete: entete)
        case .debrief: VoletDebrief(modele: modele, detail: detail, entete: entete)
        case .resume: VoletResume(detail: detail, entete: entete, supprime: { fermer() })
        }
    }

    private func volets(_ d: DetailMatch) -> [VoletMatch] {
        guard d.estPasse() else { return [.resume] }
        return d.compteRendu == nil ? [.resume, .physique, .debrief] : [.resume, .timeline, .physique, .debrief]
    }
}

/// Haut de chaque volet : l'affiche du match et le choix du volet.
struct EnteteMatch: View {
    let donnee: Donnee<DetailMatch>
    let detail: DetailMatch
    let volets: [VoletMatch]
    @Binding var volet: VoletMatch

    /// Volet affiché : le résumé si celui qui est demandé n'existe pas pour ce match.
    var choisi: VoletMatch { volets.contains(volet) ? volet : .resume }

    var body: some View {
        Affiche(detail: detail)
        BandeauDemo()
        Fraicheur(donnee: donnee)
        if volets.count > 1 {
            Picker("Partie du match", selection: Binding(get: { choisi }, set: { volet = $0 })) {
                ForEach(volets, id: \.self) { Text($0.rawValue) }
            }
            .pickerStyle(.segmented)
            .ligne(separateur: false)
        }
    }
}

/// Match affiché et saisie en cours : une relecture du serveur ne touche pas au texte qui s'écrit.
@MainActor
@Observable
final class ModeleMatch {
    let id: Int
    let donnee: Donnee<DetailMatch>
    private(set) var etat = EtatSaisie.repos
    /// Notes à chaud affichées, une fois le match reçu.
    private(set) var bilan: Bilan?

    /// Dernier texte connu du serveur.
    @ObservationIgnored private var recu = ""
    /// Vrai tant que le serveur n'a pas reçu ce qui est affiché.
    @ObservationIgnored private var enAttente = false
    @ObservationIgnored private var frappes = 0
    @ObservationIgnored private var enregistrement: Enregistrement<Bilan>?
    @ObservationIgnored private var api: Api?
    @ObservationIgnored private var ecriture: Task<Void, Never>?

    init(id: Int) {
        self.id = id
        donnee = Donnee(.match(id))
    }

    var detail: DetailMatch? { donnee.valeur }

    func relire(_ tempo: Tempo) async {
        preparer(tempo.api)
        if enAttente { await enregistrer() }
        let avant = frappes
        await donnee.relire(tempo.api)
        let brouillon = await tempo.api.brouillon(match: id)
        // une saisie a pu commencer, et même finir, pendant ces lectures
        guard let m = detail?.match, !enAttente, avant == frappes else { return }
        recu = m.bilan
        if let brouillon {
            // notes écrites sans réseau lors d'un passage précédent
            let repris = brouillon.reprendre(serveur: m.bilan)
            (bilan, enAttente) = (repris, true)
            enregistrement?.noter(repris)
        } else {
            bilan = Bilan(texte: m.bilan, ressenti: m.ressenti)
        }
    }

    private func preparer(_ api: Api) {
        guard enregistrement == nil else { return }
        self.api = api
        enregistrement = Enregistrement(envoyer: { [id] in try await api.noterBilan(id, $0) }, surEtat: { [weak self] in self?.noter($0) })
    }

    private func noter(_ etat: EtatSaisie) {
        self.etat = etat
        guard etat == .enregistre else { return }
        (recu, enAttente) = (bilan?.texte ?? "", false)
        ecrire(nil)
    }

    func changer(_ nouveau: Bilan) {
        guard nouveau != bilan else { return }
        (bilan, enAttente) = (nouveau, true)
        frappes += 1
        ecrire(Brouillon(depart: recu, bilan: nouveau))
        enregistrement?.noter(nouveau)
    }

    /// Garde ou efface le brouillon, dans l'ordre des frappes.
    private func ecrire(_ brouillon: Brouillon?) {
        guard let api else { return }
        let precedente = ecriture
        ecriture = Task { [id] in
            await precedente?.value
            if let brouillon { await api.garder(brouillon, match: id) } else { await api.oublierBrouillon(match: id) }
        }
    }

    /// Envoie la saisie en attente, sans attendre le délai habituel.
    func enregistrer() async { await enregistrement?.vider() }

    func finirLaSaisie() {
        guard enAttente else { return }
        Task { await enregistrer() }
    }

    func remplacer(_ nouveau: DetailMatch) { donnee.remplacer(nouveau) }

    func changerNotes(_ notes: [Note]) {
        guard var d = detail else { return }
        d.notes = notes
        donnee.remplacer(d)
    }
}

/// Haut de la page : les deux équipes, et entre elles le score ou l'heure.
private struct Affiche: View {
    @Environment(\.dynamicTypeSize) private var tailleTexte
    let detail: DetailMatch

    private var m: Match { detail.match }

    var body: some View {
        VStack(spacing: 12) {
            // en très grand texte, les équipes passent l'une sous l'autre
            let disposition = tailleTexte.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: 8)) : AnyLayout(HStackLayout(alignment: .top, spacing: 6))
            disposition {
                equipe(0)
                centre
                equipe(1)
            }
            VStack(spacing: 2) {
                Text(quand)
                if !m.epreuve.isEmpty { Text(m.epreuve) }
            }
            .font(.subheadline)
            .foregroundStyle(Color.gris)
            .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16)
        .padding(.horizontal, 8)
        .background(Color.fondClair, in: RoundedRectangle(cornerRadius: 10))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(lecture)
        .ligne(separateur: false)
    }

    private func equipe(_ n: Int) -> some View {
        let nom = n == 0 ? m.nomDom : m.nomExt
        return VStack(spacing: 3) {
            Text(m.abreviation(n)).font(.title3.bold()).foregroundStyle(Color.texteEquipe(m.couleur(n)))
            if !nom.isEmpty, nom.uppercased() != m.abreviation(n) { Text(nom).font(.subheadline).foregroundStyle(Color.texteDoux) }
        }
        .multilineTextAlignment(.center)
        .frame(maxWidth: .infinity)
        .padding(.top, 4)
    }

    private var centre: some View {
        Text(milieu)
            .font(detail.score == nil ? .largeTitle : .system(.largeTitle, design: .default, weight: .medium))
            .monospacedDigit()
            .lineLimit(1)
            .minimumScaleFactor(0.6)
    }

    private var milieu: String {
        if let s = detail.score, s.count == 2 { return "\(s[0]) - \(s[1])" }
        return m.quand?.echeance() == nil ? "-" : m.quand?.heure ?? "-"
    }

    private var quand: String {
        guard let d = m.quand else { return m.date }
        guard detail.score == nil, let echeance = d.echeance() else { return d.longue }
        return "\(d.longue), \(echeance)"
    }

    private var lecture: String {
        let score = detail.score.flatMap { $0.count == 2 ? "score \($0[0]) à \($0[1])" : nil }
        return ["\(m.domicile) contre \(m.exterieur)", score, quand, m.epreuve.isEmpty ? nil : m.epreuve].compactMap { $0 }.joined(separator: ", ")
    }
}
