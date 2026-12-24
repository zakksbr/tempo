import Foundation

/// `GET /api/accueil`
public struct Accueil: Codable, Hashable, Sendable {
    public let nom: String
    public let match: Match?
    public let fiche: FicheDuJour?
    public let echeances: [Echeance]

    public var bonjour: String { nom.isEmpty ? "Bonjour\u{00a0}!" : "Bonjour \(nom)\u{00a0}!" }
}

/// Fiche d'arbitre : une par jour, dans l'ordre, puis on recommence.
public struct FicheDuJour: Codable, Hashable, Sendable {
    public let id: Int
    public let titre: String
    public let texte: String
    /// À partir de 1.
    public let numero: Int
    public let total: Int

    /// La suivante, prise dans les fiches déjà reçues : elle s'affiche même sans réseau.
    public func suivante(dans fiches: [Fiche]) -> FicheDuJour? {
        let conseils = fiches.filter { $0.rubrique == .conseil }
        guard !conseils.isEmpty else { return nil }
        let position = conseils.firstIndex { $0.id == id }.map { ($0 + 1) % conseils.count } ?? 0
        let f = conseils[position]
        return FicheDuJour(id: f.id, titre: f.titre, texte: f.texte, numero: position + 1, total: conseils.count)
    }
}

/// Examen, cours ou date limite de la saison.
public struct Echeance: Codable, Hashable, Sendable, Identifiable {
    public let id: Int
    public let date: String
    public let titre: String

    public var quand: DateMatch? { DateMatch(date) }

    /// Dans une semaine au plus.
    public func estProche(maintenant: Date = Date(), calendrier: Calendar = .current) -> Bool {
        (quand?.joursAvant(maintenant: maintenant, calendrier: calendrier) ?? .max) <= 7
    }
}

extension Ressource where T == Accueil { public static var accueil: Self { .init("/api/accueil") } }

extension Api {
    /// Le serveur renvoie toujours la liste à jour. L'accueil gardé hors ligne est relu ensuite.
    private func echeances(_ d: Demande) async throws -> [Echeance] {
        let liste: [Echeance] = try await client.demander(d)
        _ = try? await lire(.accueil)
        return liste
    }

    private func corps(_ date: Date, _ titre: String) -> Valeur {
        .objet(["date": .texte(String(DateMatch.texte(de: date).prefix(10))), "titre": .texte(titre)])
    }

    public func ajouterEcheance(date: Date, titre: String) async throws -> [Echeance] {
        try await echeances(Demande(.post, "/api/echeances", corps(date, titre)))
    }
    public func modifierEcheance(_ id: Int, date: Date, titre: String) async throws -> [Echeance] {
        try await echeances(Demande(.put, "/api/echeances/\(id)", corps(date, titre)))
    }
    public func supprimerEcheance(_ id: Int) async throws -> [Echeance] {
        try await echeances(Demande(.delete, "/api/echeances/\(id)"))
    }
}
