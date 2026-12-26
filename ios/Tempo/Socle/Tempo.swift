import Foundation
import Observation
import TempoKit

enum Onglet: Hashable { case accueil, matchs, preparer, formation, progres }

/// Page ouverte par-dessus un onglet.
enum Page: Hashable {
    case match(Int, volet: VoletMatch?)
    case theme(String)
    case fiche(Int)
    case carte(Int)
    case reglages
}

/// Ce que partagent les écrans une fois connecté.
@MainActor
@Observable
final class Tempo {
    let api: Api
    let demo: Bool
    var onglet = Onglet.accueil
    /// Textes pas encore envoyés, par sujet : changer de volet ou d'onglet ne les efface pas.
    var brouillons: [String: String] = [:]

    let accueil = Donnee(.accueil)
    let matchs = Donnee(.matchs)
    let suivi = Donnee(.suivi)
    let progres = Donnee(.progres)
    let fiches = Donnee(.fiches)
    let quiz = Donnee(.quiz)

    init(api: Api, demo: Bool) { (self.api, self.demo) = (api, demo) }

    /// Envoie les réponses restées sur l'iPhone, puis relit les questions et les fiches de Formation.
    func relireLaFormation() async {
        _ = try? await api.envoyerLesReponses()
        async let a: Void = quiz.relire(api)
        async let b: Void = fiches.relire(api)
        _ = await (a, b)
    }

    /// Après un match créé, noté ou supprimé : tout ce qui en dépend est relu.
    func relireLesMatchs() async {
        async let a: Void = matchs.relire(api)
        async let b: Void = suivi.relire(api)
        async let c: Void = progres.relire(api)
        async let d: Void = accueil.relire(api)
        _ = await (a, b, c, d)
    }
}

/// Donnée du serveur : la dernière version reçue s'affiche tout de suite, puis la nouvelle la remplace.
@MainActor
@Observable
final class Donnee<T: Decodable & Sendable> {
    private(set) var valeur: T?
    /// Vrai si la dernière lecture a échoué : ce qui est affiché date de `recuLe`.
    private(set) var recuLe: Date?
    private(set) var erreur: String?
    private(set) var horsLigne = false

    private let ressource: Ressource<T>
    /// Augmente à chaque version reçue : une lecture partie avant une modification ne l'écrase pas.
    @ObservationIgnored private var version = 0

    init(_ ressource: Ressource<T>) { self.ressource = ressource }

    func relire(_ api: Api) async {
        if valeur == nil, let garde = await api.garde(ressource), valeur == nil {
            (valeur, recuLe) = (garde.valeur, garde.recuLe)
        }
        let depart = version
        do {
            let recue = try await api.lire(ressource)
            if depart == version { remplacer(recue) }
        } catch {
            noter(error)
        }
    }

    /// Nouvelle version renvoyée par une modification.
    func remplacer(_ nouvelle: T) {
        version += 1
        (valeur, recuLe, erreur, horsLigne) = (nouvelle, Date(), nil, false)
    }

    private func noter(_ echec: any Error) {
        guard !echec.estAnnulation else { return }
        horsLigne = (echec as? ErreurTempo) == .injoignable
        erreur = echec.phrase
    }
}
