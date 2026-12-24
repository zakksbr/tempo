import Foundation

/// Notes à chaud et ressenti d'un match.
public struct Bilan: Codable, Hashable, Sendable {
    public var texte: String
    public var ressenti: Int?
    public init(texte: String, ressenti: Int?) { (self.texte, self.ressenti) = (texte, ressenti) }
}

public enum EtatSaisie: Equatable, Sendable {
    case repos, enregistre
    case echec(String)
}

/// Enregistrement sans bouton : peu après la dernière frappe, en quittant l'écran ou quand
/// l'appli passe en arrière-plan. Un envoi à la fois : une réponse lente ne peut pas écraser un texte plus récent.
@MainActor
public final class Enregistrement<V: Sendable> {
    private let delai: Duration
    private let envoyer: @Sendable (V) async throws -> Void
    private let surEtat: @MainActor (EtatSaisie) -> Void
    private var enAttente: V?
    private var minuterie: Task<Void, Never>?
    private var envoi: Task<Void, Never>?

    public init(delai: Duration = .milliseconds(800), envoyer: @escaping @Sendable (V) async throws -> Void, surEtat: @escaping @MainActor (EtatSaisie) -> Void) {
        (self.delai, self.envoyer, self.surEtat) = (delai, envoyer, surEtat)
    }

    /// À appeler à chaque changement.
    public func noter(_ valeur: V) {
        enAttente = valeur
        surEtat(.repos)
        minuterie?.cancel()
        minuterie = Task { [delai, weak self] in
            try? await Task.sleep(for: delai)
            guard !Task.isCancelled else { return }
            await self?.vider()
        }
    }

    /// Envoie tout de suite ce qui attend.
    public func vider() async {
        minuterie?.cancel()
        let precedent = envoi
        let suivant = Task {
            await precedent?.value
            await self.envoyerCeQuiAttend()
        }
        envoi = suivant
        await suivant.value
    }

    private func envoyerCeQuiAttend() async {
        guard let valeur = enAttente else { return }
        enAttente = nil
        do {
            try await envoyer(valeur)
            if enAttente == nil { surEtat(.enregistre) }
        } catch {
            if enAttente == nil { enAttente = valeur }
            surEtat(.echec(error.phrase))
        }
    }
}

/// Notes à chaud pas encore reçues par le serveur, gardées sur l'iPhone jusqu'à leur envoi.
public struct Brouillon: Codable, Hashable, Sendable {
    /// Texte du serveur quand la saisie a commencé.
    public let depart: String
    public let bilan: Bilan

    public init(depart: String, bilan: Bilan) { (self.depart, self.bilan) = (depart, bilan) }

    /// Notes à reprendre. Si le serveur a reçu autre chose entre-temps, les deux textes sont gardés.
    public func reprendre(serveur: String) -> Bilan {
        guard serveur != depart, !serveur.isEmpty, !bilan.texte.contains(serveur) else { return bilan }
        guard !serveur.contains(bilan.texte) else { return Bilan(texte: serveur, ressenti: bilan.ressenti) }
        return Bilan(texte: "\(serveur)\n\(bilan.texte)", ressenti: bilan.ressenti)
    }
}

extension Api {
    private static func brouillon(_ match: Int) -> String { "brouillon/\(match)" }

    public func garder(_ brouillon: Brouillon, match: Int) async {
        guard let donnees = try? JSONEncoder().encode(brouillon) else { return }
        await cache?.ecrire(Self.brouillon(match), donnees)
    }
    public func brouillon(match: Int) async -> Brouillon? {
        guard let donnees = await cache?.lire(Self.brouillon(match))?.donnees else { return nil }
        return try? JSONDecoder().decode(Brouillon.self, from: donnees)
    }
    public func oublierBrouillon(match: Int) async { await cache?.oublier(Self.brouillon(match)) }
}
