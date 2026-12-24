import SwiftUI
import TempoKit

/// Quoi travailler au prochain match, le point sur la saison, où en est chaque critère de la grille
/// JAD, et ce que Qwen en retient.
struct PageProgres: View {
    @Environment(Tempo.self) private var tempo
    @State private var pages: [Page] = []
    @State private var reponses: Reponses<Echange>?
    @State private var conclusions = Donnee(.enseignements)
    @State private var critere: Critere?
    @State private var erreur: String?

    var body: some View {
        NavigationStack(path: $pages) {
            List {
                BandeauDemo()
                Fraicheur(donnee: tempo.progres)
                if let progres = tempo.progres.valeur {
                    priorites(progres.priorites)
                    if let reponses { saison(reponses) }
                    grille
                    memoire(progres)
                } else if tempo.progres.erreur == nil {
                    Attente()
                }
            }
            .listeTempo()
            .titre("Progrès")
            .refreshable { await relire() }
            .tenirAJour { await relire() }
            .task(id: reponses?.attendue) { _ = await reponses?.attendre() }
            .navigationDestination(for: Page.self) { $0.vue }
            .sheet(item: $critere) { FeuilleHistorique(critere: $0, versTheme: true) }
        }
    }

    private func relire() async {
        let r = reponses ?? Reponses(.discussion(.saison), api: tempo.api)
        reponses = r
        async let a: Void = tempo.progres.relire(tempo.api)
        async let b: Void = tempo.suivi.relire(tempo.api)
        async let c: Void = tempo.matchs.relire(tempo.api)
        async let d: Void = conclusions.relire(tempo.api)
        async let e: Void = r.relire()
        _ = await (a, b, c, d, e)
    }

    // MARK: Priorités

    private func priorites(_ liste: [Priorite]) -> some View {
        Section {
            if liste.isEmpty { Vide(texte: "Aucun critère ne ressort. Il faut au moins trois matchs notés dans la grille.") }
            ForEach(liste) { p in
                VuePriorite(priorite: p, ouvrirTheme: { pages.append(.theme(p.theme)) }, acquis: relire).ligne()
            }
        } header: { Titre("À travailler au prochain match") }
    }

    // MARK: Saison

    private func saison(_ reponses: Reponses<Echange>) -> some View {
        Discussion(reponses: reponses, sujet: .saison, titre: "Le point sur la saison", demandes: .saison, inviteDebut: "Faire le point avec", inviteRefaire: "Refaire le point avec") {
            AGarder(reponses: reponses, geste: "Garder", garder: true, fait: relire)
        }
    }

    private var grille: some View {
        Section {
            Text("Grille JAD, d'après vos trois derniers matchs notés. Touchez un critère pour savoir pourquoi.").font(.subheadline).foregroundStyle(Color.gris).ligne(separateur: false)
            GrilleParNiveau(criteres: Regles.criteres, niveaux: tempo.suivi.valeur?.niveaux ?? [:]) { critere = $0 }
        } header: { Titre("Où vous en êtes") }
    }

    // MARK: Mémoire de Qwen

    private func memoire(_ progres: Progres) -> some View {
        Section {
            Text(progres.memoire).font(.subheadline).foregroundStyle(Color.gris).ligne(separateur: false)
            Erreur(message: erreur)
            ForEach((conclusions.valeur ?? []).reversed()) { e in
                VStack(alignment: .leading, spacing: 6) {
                    Text(e.texte).foregroundStyle(Color.texteDoux)
                    Button("Oublier") { oublier(e) }.font(.subheadline).buttonStyle(.borderless).accessibilityLabel("Oublier : \(e.texte)")
                }
                .ligne()
            }
        } header: { Titre("Ce que Qwen retient") }
    }

    private func oublier(_ e: Enseignement) {
        erreur = nil
        Task {
            do { conclusions.remplacer(try await tempo.api.oublier(e.id)) } catch { erreur = error.phrase }
        }
    }
}

/// Critère à travailler, pourquoi, et un exercice déjà noté. Acquis, il quitte la liste.
private struct VuePriorite: View {
    @Environment(Tempo.self) private var tempo
    let priorite: Priorite
    let ouvrirTheme: () -> Void
    let acquis: @MainActor () async -> Void

    @State private var rang = 0
    @State private var enCours = false
    @State private var erreur: String?

    private var exercice: Priorite.Exercice? { priorite.exercices.isEmpty ? nil : priorite.exercices[rang % priorite.exercices.count] }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Button(action: ouvrirTheme) { Text(priorite.nom).font(.headline).foregroundStyle(.white).multilineTextAlignment(.leading) }
                .accessibilityHint("Ouvre les conseils et exercices")
            Text(priorite.raison).foregroundStyle(Color.gris)
            if let exercice {
                Text("À essayer : ").fontWeight(.semibold).foregroundStyle(.white) + Text(exercice.texte).foregroundStyle(Color.texteDoux)
                HStack(spacing: 24) {
                    Button("C'est acquis") { integrer(exercice) }.fontWeight(.semibold).disabled(enCours)
                    if priorite.exercices.count > 1 { Button("Un autre exercice") { rang += 1 } }
                }
                .padding(.top, 2)
            } else {
                Button("Noter un exercice", action: ouvrirTheme)
            }
            if let erreur { Text(erreur.enPhrase).font(.subheadline).foregroundStyle(Color.rougeTempo) }
        }
        .buttonStyle(.borderless)
        .padding(.vertical, 4)
    }

    private func integrer(_ e: Priorite.Exercice) {
        (enCours, erreur) = (true, nil)
        Task {
            do {
                try await tempo.api.modifierConseil(e.id, fait: true)
                await acquis()
            } catch {
                erreur = error.phrase
            }
            enCours = false
        }
    }
}

/// Dernières notes d'un critère et leurs raisons.
struct FeuilleHistorique: View {
    @Environment(\.dismiss) private var fermer
    @Environment(Tempo.self) private var tempo
    let critere: Critere
    /// Faux depuis la page du thème, déjà ouverte.
    let versTheme: Bool

    @State private var tout = false
    private static let nombre = 3

    var body: some View {
        let notes = (tempo.suivi.valeur ?? Suivi()).historique(critere: critere.cle, matchs: tempo.matchs.valeur ?? [])
        NavigationStack {
            List {
                Text(critere.nom).font(.title3.bold()).accessibilityAddTraits(.isHeader).ligne(separateur: false)
                if notes.isEmpty { Vide(texte: "Se note dans le débrief d'un match.") }
                ForEach(tout ? notes : Array(notes.prefix(Self.nombre))) { n in
                    NavigationLink(value: Page.match(n.match.id, volet: .debrief)) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(n.note.niveau.nom).fontWeight(.semibold).foregroundStyle(Color.niveau(n.note.niveau))
                            if !n.note.raison.isEmpty { Text(n.note.raison).foregroundStyle(Color.texteDoux) }
                            Text("\(n.match.quand?.court ?? n.match.date), \(n.match.affiche)\(n.note.auteur == .observateur ? ", noté par votre observateur" : "")")
                                .font(.subheadline)
                                .foregroundStyle(Color.gris)
                        }
                    }
                    .accessibilityHint("Ouvre le débrief du match")
                    .ligne()
                }
                if !tout, notes.count > Self.nombre { Button("Voir les \(notes.count) matchs") { tout = true }.ligne(separateur: false) }
                if versTheme { NavigationLink("Conseils et exercices", value: Page.theme(critere.theme)).ligne() }
            }
            .listeTempo()
            .titre("Grille JAD")
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Fermer") { fermer() } } }
            .navigationDestination(for: Page.self) { $0.vue }
        }
        .presentationBackground(Color.fond)
    }
}
