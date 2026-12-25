import Foundation

/// `GET /api/accueil`
public struct Accueil: Codable, Hashable, Sendable {
    public let nom: String
    public let match: Match?
    public let fiche: FicheArbitre?
    public let echeances: [Echeance]

    public var bonjour: String { nom.isEmpty ? "Bonjour\u{00a0}!" : "Bonjour \(nom)\u{00a0}!" }

    /// Ce qui arrive, dans l'ordre : le prochain match et les échéances. Le même jour, le match passe devant.
    /// Une liste gardée hors ligne peut contenir une date passée : elle n'est pas montrée.
    public func aVenir(maintenant: Date = Date(), calendrier: Calendar = .current) -> [AVenir] {
        let tout = (match.map { [AVenir.match($0)] } ?? []) + echeances.map(AVenir.echeance)
        return tout.filter { ($0.quand?.joursAvant(maintenant: maintenant, calendrier: calendrier) ?? 0) >= 0 }
            .trierStable { $0.jour < $1.jour }
    }
}

public enum AVenir: Hashable, Sendable, Identifiable {
    case match(Match)
    case echeance(Echeance)

    public var id: String {
        switch self {
        case .match: return "match"
        case .echeance(let e): return "echeance-\(e.id)"
        }
    }

    private var date: String {
        switch self {
        case .match(let m): return m.date
        case .echeance(let e): return e.date
        }
    }

    fileprivate var jour: String { String(date.prefix(10)) }
    public var quand: DateMatch? { DateMatch(date) }
}

/// Fiche d'arbitre : une autre toutes les dix minutes, dans l'ordre, puis on recommence.
public struct FicheArbitre: Codable, Hashable, Sendable {
    public let id: Int
    public let titre: String
    public let texte: String
    /// À partir de 1.
    public let numero: Int
    public let total: Int

    /// Durée d'affichage, en secondes. Les fiches changent en même temps ici et sur le site.
    private static let duree = 600.0

    /// Rang de la période de dix minutes où tombe cette heure.
    public static func periode(_ date: Date) -> Int { Int((date.timeIntervalSince1970 / duree).rounded(.down)) }
    public static func prochainChangement(apres date: Date) -> Date { Date(timeIntervalSince1970: Double(periode(date) + 1) * duree) }

    /// Celle qui s'affiche à cette heure, prise dans les fiches déjà reçues.
    public static func duMoment(dans fiches: [Fiche], a date: Date) -> FicheArbitre? {
        let conseils = fiches.filter { $0.rubrique == .conseil }
        return conseils.isEmpty ? nil : numero(periode(date) % conseils.count, dans: conseils)
    }

    private static func numero(_ position: Int, dans conseils: [Fiche]) -> FicheArbitre {
        let f = conseils[position]
        return FicheArbitre(id: f.id, titre: f.titre, texte: f.texte, numero: position + 1, total: conseils.count)
    }

    /// La suivante, prise dans les fiches déjà reçues : elle s'affiche même sans réseau.
    public func suivante(dans fiches: [Fiche]) -> FicheArbitre? {
        let conseils = fiches.filter { $0.rubrique == .conseil }
        guard !conseils.isEmpty else { return nil }
        return Self.numero(conseils.firstIndex { $0.id == id }.map { ($0 + 1) % conseils.count } ?? 0, dans: conseils)
    }
}

/// Examen, cours ou date limite de la saison.
public struct Echeance: Codable, Hashable, Sendable, Identifiable {
    public let id: Int
    public let date: String
    public let titre: String

    public var quand: DateMatch? { DateMatch(date) }
}

extension Ressource where T == Accueil { public static var accueil: Self { .init("/api/accueil") } }

extension Api {
    private func corps(_ date: Date, _ titre: String) -> Valeur {
        .objet(["date": .texte(String(DateMatch.texte(de: date).prefix(10))), "titre": .texte(titre)])
    }

    public func ajouterEcheance(date: Date, titre: String) async throws {
        try await client.envoyer(Demande(.post, "/api/echeances", corps(date, titre)))
    }
    public func modifierEcheance(_ id: Int, date: Date, titre: String) async throws {
        try await client.envoyer(Demande(.put, "/api/echeances/\(id)", corps(date, titre)))
    }
    public func supprimerEcheance(_ id: Int) async throws {
        try await client.envoyer(Demande(.delete, "/api/echeances/\(id)"))
    }
}
