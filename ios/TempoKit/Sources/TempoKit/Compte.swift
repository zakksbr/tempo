import Foundation

/// État de l'accès au serveur (`GET /api/compte`), lisible sans être connecté.
public struct Compte: Codable, Hashable, Sendable {
    /// Faux au premier lancement : l'accès reste à créer.
    public let installe: Bool
    public let connecte: Bool
    public let demo: Bool
    public let nom: String?
}

/// Façon d'entrer dans Tempo.
public enum Entree: Hashable, Sendable {
    case motDePasse(String)
    case creation(nom: String, motDePasse: String)
    /// Saison inventée, sans mot de passe.
    case demo

    /// Même règle que le serveur.
    public static let longueurMinimale = 10

    /// Assez rempli pour être envoyé.
    public var estComplete: Bool {
        switch self {
        case .motDePasse(let m): return !m.isEmpty
        case .creation(let nom, let m): return !nom.trimmingCharacters(in: .whitespaces).isEmpty && m.count >= Self.longueurMinimale
        case .demo: return true
        }
    }
}

extension Client {
    private struct Jeton: Decodable { let jeton: String }

    /// Première demande faite à une adresse : elle dit aussi si c'est bien un serveur Tempo à jour.
    public func compte() async throws -> Compte {
        do { return try await demander(Demande(.get, "/api/compte")) } catch ErreurTempo.refus(_, statut: 404), ErreurTempo.illisible {
            throw ErreurTempo.refus("cette adresse ne répond pas comme Tempo, vérifiez-la ainsi que la version du serveur", statut: 404)
        }
    }

    /// Jeton d'accès, à garder dans le trousseau.
    public func entrer(_ entree: Entree) async throws -> String {
        let demande: Demande
        switch entree {
        case .motDePasse(let m): demande = Demande(.post, "/api/connexion", .objet(["motDePasse": .texte(m)]))
        case .creation(let nom, let m): demande = Demande(.post, "/api/compte", .objet(["nom": .texte(nom), "motDePasse": .texte(m)]))
        case .demo: demande = Demande(.post, "/api/connexion", .objet(["demo": .vrai(true)]))
        }
        return try await demander(demande, Jeton.self).jeton
    }

    public func sortir() async throws { try await envoyer(Demande(.delete, "/api/connexion")) }
}
