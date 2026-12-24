import Foundation

public enum TypeLigne: String, Codable, Sendable {
    case but, carton, remplacement, blessure, tab, fin
    /// Type ajouté plus tard par le serveur : la ligne s'affiche avec son texte.
    case autre

    public init(from decoder: Decoder) throws {
        self = TypeLigne(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .autre
    }
}

public struct LigneTimeline: Codable, Hashable, Sendable {
    public let id: Int?
    public let min: String
    public let type: TypeLigne
    public let nom: String?
    public let precision: String?
    public let score: String?
    public let eq: Int?
    public let num: Int?
    public let entrant: Int?
    public let couleur: Carton?
    public let motif: String?
    public let texte: String

    public init(id: Int? = nil, min: String, type: TypeLigne, nom: String? = nil, precision: String? = nil, score: String? = nil,
                eq: Int? = nil, num: Int? = nil, entrant: Int? = nil, couleur: Carton? = nil, motif: String? = nil, texte: String = "") {
        (self.id, self.min, self.type, self.nom, self.precision, self.score) = (id, min, type, nom, precision, score)
        (self.eq, self.num, self.entrant, self.couleur, self.motif, self.texte) = (eq, num, entrant, couleur, motif, texte)
    }

    /// Un événement se corrige, une fin de période ou une séance de tirs au but non.
    public var seCorrige: Bool { id != nil && [.but, .carton, .remplacement, .blessure].contains(type) }

    /// « Mi-temps, 1 - 0 », « Fin du match, 2 - 1 »
    public func titrePeriode(derniere: Bool) -> String {
        let titre = derniere ? "Fin du match" : nom == "1re mi-temps" ? "Mi-temps" : "Fin, \(nom ?? "période")"
        return [titre, score?.replacingOccurrences(of: "-", with: " - ")].compactMap { $0 }.joined(separator: ", ")
    }

    /// « 45+2, arrêts 1:52, temps additionnel +2 »
    public var detailsPeriode: String { [min, precision ?? ""].filter { !$0.isEmpty }.joined(separator: ", ") }

    /// « sort 8, entre 14 »
    public var mouvements: String {
        [num.map { "sort \($0)" }, entrant.map { "entre \($0)" }].compactMap { $0 }.joined(separator: ", ")
    }

    /// Lecture à voix haute : « Minute 23, carton jaune, numéro 6 de CUB, comportement antisportif ».
    public func description(equipes: [String]) -> String {
        let quand = min == "TAB" ? "Tirs au but" : "Minute \(min.replacingOccurrences(of: "'", with: ""))"
        let joueur = num.map { "numéro \($0)" }
        let equipe = eq.flatMap { equipes[sur: $0] }
        let qui = [joueur, equipe].compactMap { $0 }.joined(separator: " de ")
        switch type {
        case .but: return [quand, "but", qui, score.map { "score \($0.replacingOccurrences(of: "-", with: " à "))" }].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ")
        case .carton: return [quand, "carton \(couleur?.nom.lowercased() ?? "")", qui, precision ?? ""].filter { !$0.isEmpty }.joined(separator: ", ")
        case .remplacement: return [quand, "changement", equipe ?? "", mouvements].filter { !$0.isEmpty }.joined(separator: ", ")
        case .blessure: return [quand, qui, precision ?? ""].filter { !$0.isEmpty }.joined(separator: ", ")
        case .tab, .fin, .autre: return texte
        }
    }
}

public enum Timeline {
    /// Score saisi à la main différent des buts de la timeline : ce qu'il manque, ou ce qui est en trop.
    public static func ecart(lignes: [LigneTimeline], match: Match, score: [Int]?) -> String? {
        guard let score, score.count == 2 else { return nil }
        let phrases = [0, 1].compactMap { eq -> String? in
            let ecart = score[eq] - lignes.filter { $0.type == .but && $0.eq == eq }.count
            guard ecart != 0 else { return nil }
            let nombre = Nombres.accord(abs(ecart), "but")
            return ecart > 0 ? "il manque \(nombre) de \(match.nom(eq))" : "\(nombre) de trop pour \(match.nom(eq))"
        }
        guard !phrases.isEmpty else { return nil }
        return "Score final \(score[0]) - \(score[1]) : \(phrases.joined(separator: ", ")) dans la timeline."
    }
}

/// Événement en cours de saisie : nouveau, ou repris d'une ligne de la timeline.
public struct SaisieEvenement: Hashable, Sendable {
    /// Type d'événement proposé, avec le titre de sa correction.
    public struct Choix: Hashable, Sendable, Identifiable {
        public let type: TypeLigne
        public let nom: String
        let titre: String
        public var id: TypeLigne { type }
    }

    public static let types = [
        Choix(type: .but, nom: "But", titre: "Corriger le but"),
        Choix(type: .carton, nom: "Carton", titre: "Corriger le carton"),
        Choix(type: .remplacement, nom: "Changement", titre: "Corriger le changement"),
        Choix(type: .blessure, nom: "Blessure", titre: "Corriger la blessure"),
    ]

    public var type = TypeLigne.but
    public var equipe: Int?
    public var minute = ""
    public var ajoutees = ""
    public var numero = ""
    public var entrant = ""
    public var carton = Carton.jaune
    public var motif: String?

    public init() {}

    public init(_ ligne: LigneTimeline) {
        let min = ligne.min.replacingOccurrences(of: "'", with: "").split(separator: "+").map(String.init)
        type = ligne.type
        equipe = ligne.eq
        minute = min[sur: 0] ?? ""
        ajoutees = min[sur: 1] ?? ""
        numero = ligne.num.map(String.init) ?? ""
        entrant = ligne.entrant.map(String.init) ?? ""
        carton = ligne.couleur ?? .jaune
        motif = ligne.motif
    }

    public var titre: String { Self.types.first { $0.type == type }?.titre ?? "Corriger" }

    /// Ce qui manque pour enregistrer, ou nil. Le serveur vérifie le reste.
    public var manque: String? {
        if equipe == nil { return "Choisissez l'équipe" }
        if Int(minute) == nil { return "Minute à remplir" }
        return nil
    }

    var corps: Valeur {
        var c: [String: Valeur] = [
            "type": .texte(type.rawValue),
            "eq": .entier(equipe),
            "min": .texte(ajoutees.isEmpty ? minute : "\(minute)+\(ajoutees)"),
            "num": .entier(Int(numero)),
        ]
        if type == .remplacement { c["entrant"] = .entier(Int(entrant)) }
        if type == .carton {
            c["c"] = .texte(carton.rawValue)
            c["motif"] = carton == .blanc ? .nul : .texte(motif)
        }
        return .objet(c)
    }
}
