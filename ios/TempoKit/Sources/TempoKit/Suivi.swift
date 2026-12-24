import Foundation

/// Débriefs, notes et conseils de la saison (`GET /api/debriefs`).
public struct Suivi: Codable, Hashable, Sendable {
    public var debriefs: [Constat]
    public var notes: [Note]
    /// Niveau actuel de chaque critère noté, calculé par le serveur.
    public var niveaux: [String: Niveau]
    public var conseils: [Conseil]

    public init(debriefs: [Constat] = [], notes: [Note] = [], niveaux: [String: Niveau] = [:], conseils: [Conseil] = []) {
        (self.debriefs, self.notes, self.niveaux, self.conseils) = (debriefs, notes, niveaux, conseils)
    }

    enum CodingKeys: String, CodingKey { case debriefs, notes, niveaux, conseils }

    /// Notes d'un critère, du match le plus récent au plus ancien.
    public func historique(critere: String, matchs: [MatchDeListe]) -> [NoteDeMatch] {
        let siennes = Dictionary(notes.filter { $0.critere == critere }.map { ($0.match ?? 0, $0) }, uniquingKeysWith: { a, _ in a })
        return matchs.reversed().compactMap { m in siennes[m.id].map { NoteDeMatch(match: m.match, note: $0) } }
    }

    /// Anciens constats d'un thème, du plus récent au plus ancien.
    public func constats(theme: String, matchs: [MatchDeListe]) -> [ConstatDeMatch] {
        let siens = Dictionary(debriefs.filter { $0.theme == theme }.map { ($0.match ?? 0, $0) }, uniquingKeysWith: { a, _ in a })
        return matchs.reversed().compactMap { m in siens[m.id].flatMap { $0.constat.isEmpty && $0.aTravailler.isEmpty ? nil : ConstatDeMatch(match: m.match, constat: $0) } }
    }
}

public struct NoteDeMatch: Hashable, Sendable, Identifiable {
    public let match: Match
    public let note: Note
    public var id: Int { match.id }
}

public struct ConstatDeMatch: Hashable, Sendable, Identifiable {
    public let match: Match
    public let constat: Constat
    public var id: Int { match.id }
}

public enum TypeConseil: String, Codable, Sendable { case conseil, exercice, constat }

public struct Conseil: Codable, Hashable, Sendable, Identifiable {
    public let id: Int
    public let theme: String
    public let type: TypeConseil
    public let texte: String
    public let fait: Bool
}

/// `GET /api/progres`
public struct Progres: Codable, Hashable, Sendable {
    public let priorites: [Priorite]
    public let debriefsRetenus: Int

    /// Ce que Qwen a retenu, en une phrase.
    public var memoire: String {
        switch debriefsRetenus {
        case 0: return "Il apprend de chaque débrief que vous validez."
        case 1: return "Un débrief validé. Il les relit avant d'écrire, pour noter et écrire à votre façon."
        default: return "\(debriefsRetenus) débriefs validés. Il les relit avant d'écrire, pour noter et écrire à votre façon."
        }
    }
}

public struct Priorite: Codable, Hashable, Sendable, Identifiable {
    public struct Exercice: Codable, Hashable, Sendable, Identifiable {
        public let id: Int
        public let texte: String
    }

    public let critere: String
    public let theme: String
    public let raison: String
    public let exercices: [Exercice]
    public var id: String { critere }
    public var nom: String { Regles.critere(critere)?.nom ?? critere }
    /// Ce qu'il faut essayer au prochain match, sinon pourquoi le critère ressort.
    public var enTete: String { exercices.first?.texte ?? raison }
}

/// Conclusion gardée par l'arbitre, que Qwen relit.
public struct Enseignement: Codable, Hashable, Sendable, Identifiable {
    public let id: Int
    public let theme: String?
    public let texte: String
}

/// `GET /api/montre`
public struct EtatMontre: Codable, Hashable, Sendable {
    public let derniereSynchro: String?
    public let matchsCharges: [Int]
    public let dernierCompteRendu: String?
    public let comptesRendus: Int

    public func lignes(calendrier: Calendar = .current) -> [Ligne] {
        [
            Ligne("Dernière synchronisation", Horodatage.court(iso: derniereSynchro, calendrier: calendrier)),
            Ligne("Matchs chargés", String(matchsCharges.count)),
            Ligne("Dernière timeline reçue", Horodatage.court(iso: dernierCompteRendu, calendrier: calendrier)),
            Ligne("Timelines reçues", String(comptesRendus)),
        ]
    }
}

/// Critères rangés par niveau, du plus faible au plus fort, puis ceux qui n'ont pas de note.
public struct GroupeCriteres: Hashable, Sendable, Identifiable {
    public let niveau: Niveau?
    public let criteres: [Critere]
    public var id: Int { niveau?.rawValue ?? 0 }
    public var titre: String { niveau?.pluriel ?? "Pas encore notés" }

    public static func ranger(_ criteres: [Critere], niveaux: [String: Niveau]) -> [GroupeCriteres] {
        let choix: [Niveau?] = Niveau.allCases + [nil]
        return choix.map { n in GroupeCriteres(niveau: n, criteres: criteres.filter { niveaux[$0.cle] == n }) }
            .filter { !$0.criteres.isEmpty }
    }
}
