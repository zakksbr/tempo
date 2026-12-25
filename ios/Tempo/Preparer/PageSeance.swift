import SwiftUI
import TempoKit

/// Échauffement ou séance, pas à pas : l'exercice, le temps qui reste, et Suivant. L'écran reste allumé.
struct PageSeance: View {
    @Environment(\.dismiss) private var fermer
    @AppStorage("annoncesSeance") private var aVoixHaute = false
    @State private var seance: Seance
    @State private var maintenant = Date()
    @State private var demandeArret = false
    @State private var annonces = Annonces()

    init(programme: Programme) { _seance = State(initialValue: Seance(programme, debut: Date())) }

    var body: some View {
        NavigationStack {
            Group {
                if seance.finieLe == nil { enCours } else { termine }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color.fond)
            .titre(titre)
            .toolbar {
                if seance.finieLe == nil {
                    ToolbarItem(placement: .cancellationAction) { Button("Arrêter") { demandeArret = true } }
                }
                ToolbarItem(placement: .primaryAction) {
                    Button { aVoixHaute.toggle() } label: { Image(systemName: aVoixHaute ? "speaker.wave.2.fill" : "speaker.slash") }
                        .accessibilityLabel("Annonces à voix haute")
                        .accessibilityValue(aVoixHaute ? "activées" : "coupées")
                }
            }
            .confirmationDialog("Arrêter la séance ?", isPresented: $demandeArret, titleVisibility: .visible) {
                Button("Arrêter", role: .destructive) { fermer() }
                Button("Continuer", role: .cancel) {}
            }
        }
        .sensoryFeedback(.impact, trigger: seance.position)
        .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        .onDisappear {
            UIApplication.shared.isIdleTimerDisabled = false
            annonces.taire()
        }
        .onChange(of: aVoixHaute) { _, active in if !active { annonces.taire() } }
        .task {
            while !Task.isCancelled {
                actualiser()
                try? await Task.sleep(for: .milliseconds(200))
            }
        }
    }

    private var titre: String {
        guard seance.finieLe == nil else { return "Séance" }
        let nombre = seance.partie.exercices.count
        return nombre == 1 ? seance.partie.nom : "\(seance.partie.nomCourt), \(seance.position.exercice + 1) sur \(nombre)"
    }

    // MARK: Pendant

    private var enCours: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                Avancement(seance: seance)
                exercice
                decompte
                if let ensuite = seance.suivantDeLaListe {
                    Text("Ensuite : ").foregroundStyle(Color.gris) + Text(ensuite.nom).foregroundStyle(Color.texteDoux)
                }
            }
            .padding(20)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .scrollBounceBehavior(.basedOnSize)
        .safeAreaInset(edge: .bottom) { commandes }
    }

    private var exercice: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(seance.exercice.nom).font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
            if let phase = seance.phase, !phase.nom.isEmpty {
                Text(phase.nom).font(.title2.weight(.semibold)).foregroundStyle(Color.orangeTempo)
                if !phase.geste.isEmpty { Text(phase.geste).font(.title3).foregroundStyle(Color.texteDoux) }
                if phase.passages > 1 { Text("Passage \(phase.passage) sur \(phase.passages)").foregroundStyle(Color.gris) }
            }
            if !seance.exercice.consigne.isEmpty { Text(seance.exercice.consigne).font(.title3).foregroundStyle(Color.texteDoux) }
            if !seance.partie.repere.isEmpty { Text(seance.partie.repere).foregroundStyle(Color.gris) }
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    @ViewBuilder private var decompte: some View {
        if let d = seance.decompte(a: maintenant) {
            VStack(alignment: .leading, spacing: 0) {
                Text(d.texte)
                    .font(.system(size: 104, weight: .semibold))
                    .monospacedDigit()
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .foregroundStyle(d.depasse ? Color.jauneTempo : seance.enPause ? Color.gris : .white)
                Text(precision(d)).foregroundStyle(Color.gris)
            }
            .accessibilityElement(children: .combine)
        }
    }

    private func precision(_ d: Seance.Decompte) -> String {
        if seance.enPause { return "En pause" }
        if d.exercice { return "Pour cet exercice" }
        return d.depasse ? "Au-delà du temps prévu" : "Pour toute la partie"
    }

    private var commandes: some View {
        VStack(spacing: 10) {
            HStack(spacing: 10) {
                Button("Précédent") { agir { $0.precedent(a: $1) } }.disabled(seance.auDebut)
                Button(seance.enPause ? "Reprendre" : "Pause") {
                    let enPause = seance.enPause
                    maintenant = Date()
                    if enPause { seance.reprendre(a: maintenant) } else { seance.mettreEnPause(a: maintenant) }
                }
            }
            .buttonStyle(StyleSecondaire())
            Button { agir { $0.suivant(a: $1) } } label: {
                Text(seance.auDernier ? "Terminer" : "Suivant").font(.title3).frame(minHeight: 64)
            }
            .boutonPrincipal()
        }
        .padding(.horizontal, 20)
        .padding(.vertical, 12)
        .background(Color.fond)
    }

    private func agir(_ geste: (inout Seance, Date) -> Void) {
        maintenant = Date()
        geste(&seance, maintenant)
        annoncer()
    }

    // MARK: Après

    private var termine: some View {
        VStack(spacing: 24) {
            Text("Terminé en \(max(1, (seance.ecoule(a: maintenant) + 30) / 60)) min").font(.largeTitle.bold())
            Button("Fermer") { fermer() }.boutonPrincipal()
        }
        .padding(20)
    }

    // MARK: Temps

    /// Fait avancer les temps comptés. L'iPhone vibre quand l'exercice change de lui-même, et quand le temps d'une partie est écoulé.
    private func actualiser() {
        let (avant, reste) = (seance, seance.decompte(a: maintenant))
        maintenant = Date()
        guard !seance.enPause, seance.finieLe == nil else { return }
        seance.avancer(a: maintenant)
        if seance.position != avant.position || seance.finieLe != nil {
            Annonces.vibrer()
            annoncer()
        } else if let reste, !reste.exercice, reste.secondes > 0, let d = seance.decompte(a: maintenant), d.secondes <= 0 {
            Annonces.vibrer()
            if aVoixHaute { annonces.dire("Temps écoulé") }
        }
    }

    /// Dit ce qui commence : le muscle au moment de se placer, puis chaque temps.
    private func annoncer() {
        guard aVoixHaute else { return }
        if seance.finieLe != nil { return annonces.dire("Séance terminée") }
        let nom = seance.phase?.nom ?? ""
        annonces.dire(nom.isEmpty || seance.position.phase == 0 ? seance.exercice.nom : nom)
    }
}

/// Une barre par partie, longue comme sa durée, remplie à mesure.
private struct Avancement: View {
    let seance: Seance

    private var parties: [Programme.Partie] { seance.programme.parties }
    private var total: Double { parties.reduce(0) { $0 + poids($1) } }
    private func poids(_ partie: Programme.Partie) -> Double { Double(max(60, partie.duree ?? 60)) }

    private func rempli(_ i: Int) -> Double {
        let courante = seance.position.partie
        return i == courante ? seance.avancement : i < courante ? 1 : 0
    }

    var body: some View {
        GeometryReader { espace in
            let largeur = max(0, espace.size.width - 4 * Double(parties.count - 1))
            HStack(spacing: 4) {
                ForEach(parties.indices, id: \.self) { i in
                    let longueur = largeur * poids(parties[i]) / total
                    ZStack(alignment: .leading) {
                        Rectangle().fill(i == seance.position.partie ? Color.gris.opacity(0.5) : Color.fondBouton)
                        Rectangle().fill(Color.orangeTempo).frame(width: longueur * rempli(i))
                    }
                    .frame(width: longueur)
                }
            }
        }
        .frame(height: 5)
        .accessibilityElement()
        .accessibilityLabel("Partie \(seance.position.partie + 1) sur \(parties.count)")
    }
}

private struct StyleSecondaire: ButtonStyle {
    @Environment(\.isEnabled) private var actif

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity, minHeight: 50)
            .background(Color.fondBouton, in: RoundedRectangle(cornerRadius: 10))
            .opacity(!actif ? 0.4 : configuration.isPressed ? 0.7 : 1)
            .contentShape(Rectangle())
    }
}
