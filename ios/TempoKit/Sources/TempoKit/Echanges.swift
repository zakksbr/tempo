import Foundation

/// À qui confier le travail.
public enum Redacteur: String, Codable, Sendable, CaseIterable, Identifiable {
    case claude, qwen
    public var id: String { rawValue }
    public var nom: String { self == .claude ? "Claude" : "Qwen" }
}

/// Qui est branché sur le serveur (`GET /api/claude`).
public struct Branches: Codable, Hashable, Sendable {
    public let claude: Bool
    public let qwen: Bool
    public init(claude: Bool = false, qwen: Bool = false) { (self.claude, self.qwen) = (claude, qwen) }
    public var possibles: [Redacteur] { [claude ? .claude : nil, qwen ? .qwen : nil].compactMap { $0 } }
}

public enum EtatReponse: String, Codable, Sendable {
    case attente, enCours = "en_cours", pret, echec
}

/// Réponse écrite par Claude ou Qwen : un échange ou un rapport.
public protocol Reponse {
    var id: Int { get }
    var etat: EtatReponse { get }
    var choix: Redacteur? { get }
    var par: Redacteur? { get }
    var debut: String? { get }
}

extension Reponse {
    public var enAttente: Bool { etat == .attente || etat == .enCours }

    /// Qui écrit, depuis quand.
    public func phraseAttente(maintenant: Date = Date()) -> String {
        guard let depart = Horodatage.lire(debut) else { return "Une autre demande se termine." }
        let duree = Horodatage.depuis(depart, maintenant: maintenant)
        guard par == .qwen else { return "Claude écrit, \(duree)." }
        let relais = choix == .claude ? " à la place de Claude" : ""
        return "Qwen écrit\(relais), \(duree). Comptez plusieurs minutes, vous pouvez fermer l'appli."
    }

    public var signature: String? {
        guard par == .qwen else { return nil }
        return choix == .claude ? "Écrit par Qwen, Claude n'était pas disponible." : "Écrit par Qwen."
    }
}

public enum EtatProposition: String, Codable, Sendable { case propose, garde, ecarte, remplace }
public enum TypeProposition: String, Codable, Sendable { case exercice, retenir, critere }

/// Ce qu'une réponse propose d'ajouter à Tempo.
public struct Proposition: Codable, Hashable, Sendable {
    public let type: TypeProposition
    public let etat: EtatProposition
    public let texte: String
    public let theme: String?
    public let critere: String?
    public let niveau: Niveau?

    public var titre: String {
        switch type {
        case .exercice: return "À travailler"
        case .retenir: return "À retenir"
        case .critere: return "Grille"
        }
    }

    public var phrase: String {
        guard type == .critere, let critere, let niveau else { return texte }
        return "\(Regles.critere(critere)?.nom ?? critere) passe en « \(niveau.nom.lowercased()) ». \(texte)"
    }

    fileprivate var genre: String { "\(type.rawValue)-\(critere ?? "")" }
}

public struct Echange: Codable, Hashable, Sendable, Identifiable, Reponse {
    public let id: Int
    public let question: String
    public let etat: EtatReponse
    public let reponse: String
    public let debrief: String
    public let valide: Int
    public let erreur: String?
    public let choix: Redacteur?
    public let par: Redacteur?
    public let debut: String?
    public let aGarder: [Proposition]

    enum CodingKeys: String, CodingKey { case id, question, etat, reponse, debrief, valide, erreur, choix, par, debut = "debut_le", aGarder }
}

/// Proposition à montrer, avec ce qu'il faut pour la garder ou l'écarter.
public struct PropositionAffichee: Hashable, Sendable, Identifiable {
    public let echange: Int
    public let position: Int
    public let proposition: Proposition
    public var id: String { proposition.genre }
}

extension Array where Element == Echange {
    /// La plus récente de chaque genre. Un changement de niveau déjà gardé se lit dans la grille.
    public var propositions: [PropositionAffichee] {
        var ordre: [String] = []
        var parGenre: [String: PropositionAffichee] = [:]
        for e in self {
            for (n, p) in e.aGarder.enumerated() where p.etat == .propose || p.etat == .garde {
                if parGenre[p.genre] == nil { ordre.append(p.genre) }
                parGenre[p.genre] = PropositionAffichee(echange: e.id, position: n, proposition: p)
            }
        }
        return ordre.compactMap { parGenre[$0] }.filter { $0.proposition.etat == .propose || $0.proposition.type != .critere }
    }

    public var resteAGarder: Bool { contains { $0.aGarder.contains { $0.etat == .propose } } }
    /// Le débrief est réécrit en entier à chaque échange : seul le dernier compte.
    public var dernierDebrief: Echange? { last { !$0.debrief.isEmpty } }
    public var attendu: Bool { contains(where: \.enAttente) }

    /// Notes, exercice ou texte encore à valider par l'arbitre.
    public func aValider(notes: [Note]) -> Bool {
        !attendu && (notes.contains { $0.auteur == .propose } || resteAGarder || contains { !$0.debrief.isEmpty && $0.valide == 0 })
    }
}

/// Demandes envoyées par les boutons, sans rien écrire : les mêmes que sur le web, le serveur les reconnaît.
public struct DemandesToutesFaites: Hashable, Sendable {
    public let premiere: String
    public let refaire: String

    public static let debrief = DemandesToutesFaites(premiere: "Débriefe ce match.", refaire: "Refais ce débrief.")
    public static let saison = DemandesToutesFaites(
        premiere: "Fais le point sur ma saison et aide-moi à préparer mon prochain match.",
        refaire: "Refais le point sur ma saison."
    )

    public func contient(_ question: String) -> Bool { question == premiere || question == refaire }
}

public struct Rapport: Codable, Hashable, Sendable, Identifiable, Reponse {
    public struct Resultat: Codable, Hashable, Sendable {
        public let texte: String
        public let aVerifier: [String]
    }

    public let id: Int
    public let titre: String
    public let etat: EtatReponse
    public let resultat: Resultat?
    public let erreur: String?
    public let choix: Redacteur?
    public let par: Redacteur?
    public let debut: String?
    public let fini: String?

    enum CodingKeys: String, CodingKey { case id, titre, etat, resultat, erreur, choix, par, debut = "debut_le", fini = "fini_le" }

    /// Nombres du brouillon absents des notes et du match.
    public var alerteNombres: String? {
        guard let nombres = resultat?.aVerifier, !nombres.isEmpty else { return nil }
        return "À vérifier : \(nombres.joined(separator: ", ")) \(nombres.count > 1 ? "ne figurent" : "ne figure") pas dans vos notes."
    }

    /// « [à préciser …] » laissés dans le texte.
    public static func alerteTrous(_ texte: String) -> String? {
        let trous = texte.lowercased().components(separatedBy: "[à préciser").count - 1
        guard trous > 0 else { return nil }
        return "\(trous > 1 ? "\(trous) informations manquent" : "Une information manque"), à compléter entre crochets."
    }

    /// Sujet d'un rapport : un carton du match.
    public static func sujet(_ l: LigneTimeline, match: Match) -> String {
        "\(l.min) \(l.couleur?.nom.lowercased() ?? ""), n° \(l.num.map(String.init) ?? "?") \(match.abreviation(l.eq ?? 0))"
    }
}
