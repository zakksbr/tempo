import Foundation

public struct Question: Codable, Hashable, Sendable, Identifiable {
    public let id: Int
    public let theme: String
    public let question: String
    /// Le premier choix est le bon. Vide : question ouverte.
    public let choix: [String]
    public let explication: String
    public let source: String
    /// Numéro YouTube, vide pour une question écrite.
    public let video: String
    public let debut: Double
    public let arret: Double
    /// Résultat de la dernière réponse, nil si la question n'a jamais été vue.
    public let juste: Bool?
    public let le: String?

    public var estFilmee: Bool { !video.isEmpty }
    public var estOuverte: Bool { choix.isEmpty }
    public var lienYouTube: URL? { estFilmee ? URL(string: "https://www.youtube.com/watch?v=\(video)&t=\(Int(debut))s") : nil }

    /// Ratées d'abord, puis jamais vues, puis réussies.
    fileprivate var urgence: Int { juste == false ? 0 : juste == nil ? 1 : 2 }
}

/// Question d'une série : ses choix sont mélangés, le bon est retenu à part.
public struct QuestionPosee: Hashable, Sendable, Identifiable {
    public let question: Question
    public let choix: [String]
    public var bonne: String? { question.choix.first }
    public var id: Int { question.id }
}

/// Choix des questions d'une série et bilan par thème, comme sur le web (`web/src/quiz.js`).
public enum Quiz {
    public static let taille = 10
    /// Temps laissé par la FFF pour décider.
    public static let secondesFFF = 5

    /// Une moitié au plus de questions ratées : la série apporte toujours du nouveau s'il en reste.
    public static func composer(_ questions: [Question], taille: Int = taille) -> [QuestionPosee] {
        var hasard = SystemRandomNumberGenerator()
        return composer(questions, taille: taille, hasard: &hasard)
    }

    public static func composer<H: RandomNumberGenerator>(_ questions: [Question], taille: Int = taille, hasard: inout H) -> [QuestionPosee] {
        let triees = questions.shuffled(using: &hasard).trierStable { a, b in
            a.urgence != b.urgence ? a.urgence < b.urgence : (a.le ?? "") < (b.le ?? "")
        }
        let ratees = triees.filter { $0.juste == false }
        let autres = triees.filter { $0.juste != false }
        let nombre = min(ratees.count, max((taille + 1) / 2, taille - autres.count))
        return preparer(Array(ratees.prefix(nombre) + autres.prefix(max(0, taille - nombre))), hasard: &hasard)
    }

    public static func preparer(_ questions: [Question]) -> [QuestionPosee] {
        var hasard = SystemRandomNumberGenerator()
        return preparer(questions, hasard: &hasard)
    }

    static func preparer<H: RandomNumberGenerator>(_ questions: [Question], hasard: inout H) -> [QuestionPosee] {
        questions.shuffled(using: &hasard).map { QuestionPosee(question: $0, choix: $0.choix.shuffled(using: &hasard)) }
    }

    public struct Theme: Hashable, Sendable, Identifiable {
        public let nom: String
        public let questions: [Question]
        public var id: String { nom }
        public var vues: Int { questions.filter { $0.juste != nil }.count }
        public var justes: Int { questions.filter { $0.juste == true }.count }
        /// « 3 justes sur 8 », ou « 8 questions » si aucune n'a été vue.
        public var bilan: String {
            vues == 0 ? Nombres.accord(questions.count, "question") : "\(Nombres.accord(justes, "juste")) sur \(questions.count)"
        }
    }

    public static func parTheme(_ questions: [Question]) -> [Theme] {
        var ordre: [String] = []
        var parNom: [String: [Question]] = [:]
        for q in questions {
            if parNom[q.theme] == nil { ordre.append(q.theme) }
            parNom[q.theme, default: []].append(q)
        }
        return ordre.map { Theme(nom: $0, questions: parNom[$0] ?? []) }
    }

    /// « Répondu en 4 s. La FFF en laisse 5. »
    public static func delai(depuis debut: Date, maintenant: Date = Date()) -> String {
        "Répondu en \(max(1, Int(maintenant.timeIntervalSince(debut).rounded()))) s. La FFF en laisse \(secondesFFF)."
    }
}

/// Série en cours : où en est l'arbitre et ce qu'il a répondu.
public struct Serie: Hashable, Sendable {
    public let questions: [QuestionPosee]
    public private(set) var position = 0
    public private(set) var resultats: [Int: Bool] = [:]

    public init(_ questions: [QuestionPosee]) { self.questions = questions }

    public var courante: QuestionPosee? { questions[sur: position] }
    public var estFinie: Bool { position >= questions.count }
    public var estDerniere: Bool { position == questions.count - 1 }
    public var avancee: String { "\(min(position + 1, questions.count)) sur \(questions.count)" }
    public var ratees: [QuestionPosee] { questions.filter { resultats[$0.id] != true } }
    public var score: String { "\(Nombres.accord(questions.count - ratees.count, "juste")) sur \(questions.count)" }

    public mutating func noter(_ juste: Bool) {
        if let q = courante { resultats[q.id] = juste }
    }

    public mutating func suivante() { position = min(position + 1, questions.count) }
}
