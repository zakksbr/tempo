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
    /// Faute à juger de l'onglet Formation, rangée par geste dans `theme`. Nil : reçue d'un serveur plus ancien.
    public let formation: Bool?
    /// Dernier choix donné.
    public let choisi: String?
    /// Rayon d'une carte de révision, dont `theme` est le paquet. Vide ou nil pour une question de quiz.
    public let groupe: String?

    public var estFilmee: Bool { !video.isEmpty }
    public var estOuverte: Bool { choix.isEmpty }
    public var estFauteAJuger: Bool { formation == true }
    public var estCarte: Bool { !(groupe ?? "").isEmpty }
    public var lienYouTube: URL? { estFilmee ? URL(string: "https://www.youtube.com/watch?v=\(video)&t=\(Int(debut))s") : nil }

    /// Ratées d'abord, puis jamais vues, puis réussies.
    fileprivate var urgence: Int { juste == false ? 0 : juste == nil ? 1 : 2 }
}

/// Question d'une série : ses choix ne sont plus dans l'ordre reçu, le bon est retenu à part.
public struct QuestionPosee: Hashable, Sendable, Identifiable {
    public let question: Question
    public let choix: [String]
    public var bonne: String? { question.choix.first }
    public var id: Int { question.id }
}

/// Choix des questions d'une série et bilan par thème, comme sur le web (`web/src/quiz.js`).
public enum Quiz {
    public static let taille = 10
    /// Cartes tirées de tous les paquets.
    public static let melange = 20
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

    /// Toutes les cartes d'un paquet, celles à revoir et les nouvelles comprises.
    public static func entier(_ cartes: [Question]) -> [QuestionPosee] { composer(cartes, taille: cartes.count) }

    public static func preparer(_ questions: [Question]) -> [QuestionPosee] {
        var hasard = SystemRandomNumberGenerator()
        return preparer(questions, hasard: &hasard)
    }

    static func preparer<H: RandomNumberGenerator>(_ questions: [Question], hasard: inout H) -> [QuestionPosee] {
        questions.shuffled(using: &hasard).map { q in
            QuestionPosee(question: q, choix: q.estFauteAJuger ? q.choix.trierStable { Decision($0) < Decision($1) } : q.choix.shuffled(using: &hasard))
        }
    }

    public struct Theme: Hashable, Sendable, Identifiable {
        public let nom: String
        public let questions: [Question]
        public var id: String { nom }
        public var vues: Int { questions.filter { $0.juste != nil }.count }
        public var justes: Int { questions.filter { $0.juste == true }.count }
        /// « 3 justes sur 8 », ou « 8 questions » si aucune n'a été vue.
        public func bilan(_ mot: String, juste: String = "juste") -> String {
            vues == 0 ? Nombres.accord(questions.count, mot) : "\(Nombres.accord(justes, juste)) sur \(questions.count)"
        }
    }

    public static func parTheme(_ questions: [Question]) -> [Theme] { ranger(questions, par: \.theme) }

    /// Rayons des cartes, chacun avec ses paquets.
    public static func parGroupe(_ cartes: [Question]) -> [Theme] { ranger(cartes) { $0.groupe ?? "" } }

    /// Dans l'ordre d'arrivée des noms.
    private static func ranger(_ questions: [Question], par nom: (Question) -> String) -> [Theme] {
        var ordre: [String] = []
        var parNom: [String: [Question]] = [:]
        for q in questions {
            if parNom[nom(q)] == nil { ordre.append(nom(q)) }
            parNom[nom(q), default: []].append(q)
        }
        return ordre.map { Theme(nom: $0, questions: parNom[$0] ?? []) }
    }

    /// « Répondu en 4 s. La FFF en laisse 5. » La FFF ne donne pas de temps pour les fautes à juger.
    public static func delai(depuis debut: Date, maintenant: Date = Date(), faute: Bool = false) -> String {
        let reponse = "Répondu en \(max(1, Int(maintenant.timeIntervalSince(debut).rounded()))) s."
        return faute ? reponse : "\(reponse) La FFF en laisse \(secondesFFF)."
    }
}

/// Réponse à une faute à juger. Les choix vont toujours du jeu qui continue au carton rouge.
enum Decision: Int, Comparable {
    case laisser, faute, jaune, rouge, simulation

    init(_ choix: String) {
        if choix == "Je laisse jouer" { self = .laisser }
        else if choix.hasPrefix("Simulation") { self = .simulation }
        else { self = choix.contains("rouge") ? .rouge : choix.contains("jaune") ? .jaune : .faute }
    }

    var siffleUneFaute: Bool { self != .laisser && self != .simulation }
    static func < (a: Decision, b: Decision) -> Bool { a.rawValue < b.rawValue }
}

/// D'après la dernière réponse à chaque action, comme sur le web.
public struct BilanFautes: Hashable, Sendable {
    public let jugees: Int
    public let manquees: Int
    public let aTort: Int
    public let sanctions: Int

    public init(_ questions: [Question]) {
        let vues = questions.filter { $0.juste != nil }
        let ratees = vues.compactMap { q -> (vraie: Bool, sifflee: Bool)? in
            guard q.juste == false, let bonne = q.choix.first, let choisi = q.choisi, !choisi.isEmpty else { return nil }
            return (Decision(bonne).siffleUneFaute, Decision(choisi).siffleUneFaute)
        }
        jugees = vues.count
        manquees = ratees.filter { $0.vraie && !$0.sifflee }.count
        aTort = ratees.filter { !$0.vraie && $0.sifflee }.count
        sanctions = ratees.count - manquees - aTort
    }

    /// « 14 actions jugées : 3 fautes manquées, 2 sifflées à tort. » Nil si rien n'est jugé.
    public var phrase: String? {
        guard jugees > 0 else { return nil }
        func s(_ n: Int) -> String { n > 1 ? "s" : "" }
        let erreurs = [
            manquees > 0 ? "\(Nombres.accord(manquees, "faute")) manquée\(s(manquees))" : nil,
            aTort > 0 ? "\(aTort) sifflée\(s(aTort)) à tort" : nil,
            sanctions > 0 ? "\(Nombres.accord(sanctions, "sanction")) à revoir" : nil,
        ].compactMap { $0 }
        return "\(Nombres.accord(jugees, "action")) jugée\(s(jugees)) : \(erreurs.isEmpty ? "tout est juste" : erreurs.joined(separator: ", "))."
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
    /// Série de cartes : le résultat se dit autrement.
    public var deCartes: Bool { questions.first?.question.estCarte ?? false }
    public var score: String { "\(Nombres.accord(questions.count - ratees.count, deCartes ? "sue" : "juste")) sur \(questions.count)" }

    public mutating func noter(_ juste: Bool) {
        if let q = courante { resultats[q.id] = juste }
    }

    public mutating func suivante() { position = min(position + 1, questions.count) }
}
