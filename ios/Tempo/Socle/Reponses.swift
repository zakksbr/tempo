import Foundation
import Observation
import TempoKit

/// Ce que Claude ou Qwen écrit : une discussion, ou les rapports d'un match. Tant qu'une réponse est
/// attendue, le serveur est interrogé toutes les 2 secondes.
@MainActor
@Observable
final class Reponses<R: Reponse & Decodable & Sendable> {
    private(set) var liste: [R] = []
    private(set) var branches = Branches()
    private(set) var erreur: String?
    /// Une action est en cours : les boutons attendent.
    private(set) var occupe = false

    @ObservationIgnored private let api: Api
    @ObservationIgnored private let ressource: Ressource<[R]>

    init(_ ressource: Ressource<[R]>, api: Api) { (self.ressource, self.api) = (ressource, api) }

    var attendue: Bool { liste.contains(where: \.enAttente) }

    func relire() async {
        if liste.isEmpty, let garde = await api.garde(ressource) { liste = garde.valeur }
        async let qui = try? api.lire(.branches)
        async let nouvelle = try? api.lire(ressource)
        if let nouvelle = await nouvelle { liste = nouvelle }
        // personne ne répond sans réseau : aucun bouton n'est proposé
        branches = await qui ?? Branches()
    }

    /// Attend la réponse en cours. Renvoie vrai quand elle est arrivée, faux si l'écran s'est fermé avant.
    func attendre() async -> Bool {
        guard attendue else { return false }
        while attendue {
            do { try await Task.sleep(for: .seconds(2)) } catch { return false }
            if let nouvelle = try? await api.lire(ressource) { liste = nouvelle }
        }
        return true
    }

    /// Lance une action, puis relit la liste. Renvoie faux en cas d'échec.
    @discardableResult
    func faire(_ action: @MainActor (Api) async throws -> Void) async -> Bool {
        guard !occupe else { return false }
        (occupe, erreur) = (true, nil)
        defer { occupe = false }
        do {
            try await action(api)
            liste = try await api.lire(ressource)
            return true
        } catch {
            erreur = error.phrase
            return false
        }
    }
}
