import Foundation

/// Échauffement ou séance d'entraînement, lu dans la fiche de l'arbitre : un tableau avec une ligne par
/// partie, et ses exercices séparés par « · ». Une durée entre parenthèses donne son décompte à un exercice.
public struct Programme: Hashable, Sendable, Identifiable {
    /// Fiche de l'avant-match qui se retrouve aussi avec les séances.
    public static let echauffement = "L'échauffement"

    public struct Partie: Hashable, Sendable {
        public let nom: String
        /// En secondes.
        public let duree: Int?
        public let repere: String
        public let exercices: [Exercice]

        /// Premier mot d'un nom trop long pour la barre de titre.
        public var nomCourt: String { nom.count <= Programme.nomLong / 2 ? nom : nom.split(separator: " ").first.map(String.init) ?? nom }
    }

    public struct Exercice: Hashable, Sendable {
        public let nom: String
        public let consigne: String
        /// Vide si l'arbitre passe à la suite lui-même.
        public let phases: [Phase]
    }

    /// Temps compté, qui s'enchaîne avec le suivant.
    public struct Phase: Hashable, Sendable {
        public let nom: String
        public let geste: String
        public let duree: Int
        /// Passage en cours et nombre de passages, pour un étirement ou une course faits plusieurs fois.
        public let passage: Int
        public let passages: Int
    }

    public let parties: [Partie]
    public var id: Self { self }
    /// Somme des durées écrites dans la fiche.
    public var minutes: Int { (parties.reduce(0) { $0 + ($1.duree ?? 0) } + 30) / 60 }

    static let enPlace = "En place"
    private static let secondesEnPlace = 5
    /// Avant une série de courses, le temps de rejoindre la ligne.
    private static let secondesAvantCourse = 10
    private static let repetitionsMaximum = 60
    private static let passagesMaximum = 4
    /// Au-delà, la suite d'un nom après sa première virgule passe dans la consigne.
    private static let nomLong = 45

    /// Nil si la fiche n'a pas de tableau d'exercices : elle se lit, mais ne se suit pas pas à pas.
    public init?(_ texte: String) {
        let tableaux = TexteFiche.decouper(texte.replacingOccurrences(of: "**", with: "")).compactMap { bloc -> (titres: [String], lignes: [[String]])? in
            if case .tableau(let titres, let lignes) = bloc { return (titres, lignes) }
            return nil
        }
        func colonne(_ nom: String, _ titres: [String]) -> Int? { titres.firstIndex { Recherche.mots($0).first == nom } }
        guard let (titres, lignes) = tableaux.first(where: { colonne("exercices", $0.titres) != nil }),
              let exercices = colonne("exercices", titres) else { return nil }
        let (duree, repere) = (colonne("duree", titres), colonne("repere", titres))
        let enchaine = tableaux.first { $0.titres.dropFirst().contains { Self.parenthese($0).duree != nil } }

        parties = lignes.compactMap { ligne in
            let contenu = ligne[sur: exercices] ?? ""
            let secondes = duree.flatMap { ligne[sur: $0] }.flatMap(Self.secondes)
            // « voir le tableau ci-dessous » : les exercices sont dans l'autre tableau
            let renvoi = Recherche.mots(contenu).contains("tableau")
            let siens = renvoi ? enchaine.map { Self.enchainer($0.titres, $0.lignes, duree: secondes) } : nil
            let nom = TexteFiche.sansPuce(ligne[sur: 0] ?? "")
            let liste = siens ?? Self.lister(contenu, partie: nom)
            guard !liste.isEmpty else { return nil }
            return Partie(nom: nom, duree: secondes, repere: repere.flatMap { ligne[sur: $0] } ?? "", exercices: liste)
        }
        if parties.isEmpty { return nil }
    }

    /// « 2 allers chacun : montées de genoux · pas chassés (gauche, puis droite) »
    private static func lister(_ contenu: String, partie: String) -> [Exercice] {
        var reste = contenu
        var commune = ""
        if let deuxPoints = contenu.range(of: " : ") {
            commune = contenu[..<deuxPoints.lowerBound].replacingOccurrences(of: " chacun", with: "")
            reste = String(contenu[deuxPoints.upperBound...])
        }
        let bruts = reste.components(separatedBy: "·").map(parenthese).filter { !$0.nom.isEmpty }
        if let fois = nombre(commune, "fois"), let courses = repeter(bruts, fois) { return [Exercice(nom: partie, consigne: "", phases: courses)] }
        guard let (tours, precision) = nombre(debutDe: commune, "tours") else { return bruts.map { exercice($0, [commune]) } }
        return (1...tours).flatMap { tour in bruts.map { exercice($0, ["Tour \(tour) sur \(tours)", $0.duree == nil ? precision : ""]) } }
    }

    private static func exercice(_ brut: (nom: String, detail: String, duree: Int?), _ avant: [String]) -> Exercice {
        let (nom, suite) = couper(brut.nom)
        let consigne = (avant + [suite, brut.detail]).filter { !$0.isEmpty }.map(majuscule).joined(separator: ". ")
        let phases = brut.duree.map { [Phase(nom: "", geste: "", duree: $0, passage: 1, passages: 1)] } ?? []
        return Exercice(nom: majuscule(nom), consigne: consigne, phases: phases)
    }

    /// « 10 fois : Courir 68 m (15 s) · Récupérer (20 s) » : les temps s'enchaînent sans rien toucher.
    /// Nil si l'un d'eux n'est pas compté.
    private static func repeter(_ bruts: [(nom: String, detail: String, duree: Int?)], _ fois: Int) -> [Phase]? {
        let temps = bruts.compactMap { b in b.duree.map { (nom: majuscule(b.nom), duree: $0) } }
        guard !temps.isEmpty, temps.count == bruts.count else { return nil }
        return [Phase(nom: enPlace, geste: "", duree: secondesAvantCourse, passage: 1, passages: 1)] + (1...fois).flatMap { passage in
            temps.map { Phase(nom: $0.nom, geste: "", duree: $0.duree, passage: passage, passages: fois) }
        }
    }

    /// « 10 fois » -> 10
    private static func nombre(_ texte: String, _ mot: String) -> Int? {
        nombre(debutDe: texte, mot).flatMap { $0.suite.isEmpty ? $0.nombre : nil }
    }

    /// « 3 tours, 30 s entre les exercices » -> 3 et la suite
    private static func nombre(debutDe texte: String, _ mot: String) -> (nombre: Int, suite: String)? {
        let chiffres = texte.prefix(while: \.isNumber)
        guard let n = Int(chiffres), (1...repetitionsMaximum).contains(n), texte.dropFirst(chiffres.count).hasPrefix(" \(mot)") else { return nil }
        return (n, texte.dropFirst(chiffres.count + 1 + mot.count).trimmingCharacters(in: CharacterSet(charactersIn: ", ")))
    }

    private static func couper(_ nom: String) -> (nom: String, suite: String) {
        guard nom.count > nomLong, let virgule = nom.range(of: ", ") else { return (nom, "") }
        return (String(nom[..<virgule.lowerBound]), String(nom[virgule.upperBound...]))
    }

    /// Une ligne par muscle, une colonne par temps. Recommencé autant de fois que la durée de la partie le permet.
    private static func enchainer(_ titres: [String], _ lignes: [[String]], duree: Int?) -> [Exercice] {
        let temps = titres.enumerated().dropFirst().compactMap { i, titre -> (colonne: Int, nom: String, duree: Int)? in
            let (nom, _, duree) = parenthese(titre)
            return duree.map { (i, nom, $0) }
        }
        let unPassage = lignes.count * temps.reduce(0) { $0 + $1.duree }
        guard unPassage > 0 else { return [] }
        let passages = min(passagesMaximum, max(1, Int((Double(duree ?? 0) / Double(unPassage)).rounded())))
        return lignes.map { ligne in
            let suite = (1...passages).flatMap { passage in
                temps.map { Phase(nom: $0.nom, geste: ligne[sur: $0.colonne] ?? "", duree: $0.duree, passage: passage, passages: passages) }
            }
            return Exercice(nom: ligne[sur: 0] ?? "", consigne: "", phases: [Phase(nom: enPlace, geste: "", duree: secondesEnPlace, passage: 1, passages: 1)] + suite)
        }
    }

    /// « Footing lent (3 min) » : le nom, puis ce que dit la parenthèse finale, durée ou précision.
    static func parenthese(_ texte: String) -> (nom: String, detail: String, duree: Int?) {
        let net = texte.trimmingCharacters(in: .whitespaces)
        guard net.hasSuffix(")"), let ouvrante = net.lastIndex(of: "(") else { return (net, "", nil) }
        let nom = net[..<ouvrante].trimmingCharacters(in: .whitespaces)
        let dedans = String(net[net.index(after: ouvrante)...].dropLast())
        if let duree = secondes(dedans) { return (nom, "", duree) }
        return (nom, dedans, nil)
    }

    /// « 3 min », « 45 s » ou « 1 min 30 » -> secondes, ou nil si le texte dit autre chose.
    static func secondes(_ texte: String) -> Int? {
        let mots = texte.replacingOccurrences(of: "\u{00a0}", with: " ").split(separator: " ")
        guard mots.count >= 2, let n = Int(mots[0]), n > 0, n <= 180 else { return nil }
        switch (mots[1], mots.count) {
        case ("s", 2): return n
        case ("min", 2): return n * 60
        case ("min", 3...4):
            guard let s = Int(mots[2]), (0..<60).contains(s), mots.count == 3 || mots[3] == "s" else { return nil }
            return n * 60 + s
        default: return nil
        }
    }

    private static func majuscule(_ texte: String) -> String { texte.prefix(1).uppercased() + texte.dropFirst() }
}

/// Séance en cours. Tout se calcule sur l'heure : l'iPhone peut se mettre en veille entre-temps.
public struct Seance: Hashable, Sendable {
    public struct Position: Hashable, Sendable {
        public fileprivate(set) var partie = 0
        public fileprivate(set) var exercice = 0
        public fileprivate(set) var phase = 0
    }

    /// Temps restant, négatif une fois dépassé.
    public struct Decompte: Hashable, Sendable {
        public let secondes: Int
        /// Vrai pour le temps de l'exercice, faux pour celui de toute la partie.
        public let exercice: Bool
        public var depasse: Bool { secondes < 0 }
        /// « 2:05 », ou « +0:12 » une fois dépassé.
        public var texte: String { (depasse ? "+" : "") + Seance.minutes(abs(secondes)) }
    }

    public let programme: Programme
    public private(set) var position = Position()
    public private(set) var finieLe: Date?
    private var debut: Date
    private var debutPhase: Date
    /// Un départ par partie commencée : revenir en arrière ne rend pas le temps passé.
    private var departs: [Date]
    private var pauseLe: Date?

    public init(_ programme: Programme, debut: Date) {
        (self.programme, self.debut, debutPhase, departs) = (programme, debut, debut, [debut])
    }

    public var enPause: Bool { pauseLe != nil }
    public var partie: Programme.Partie { programme.parties[position.partie] }
    public var exercice: Programme.Exercice { partie.exercices[position.exercice] }
    public var phase: Programme.Phase? { exercice.phases[sur: position.phase] }

    /// Part de la partie déjà faite, de 0 à 1.
    public var avancement: Double {
        let dansLExercice = exercice.phases.isEmpty ? 0 : Double(position.phase) / Double(exercice.phases.count)
        return (Double(position.exercice) + dansLExercice) / Double(partie.exercices.count)
    }

    public var auDebut: Bool { position.partie == 0 && position.exercice == 0 }
    public var auDernier: Bool { position.partie == programme.parties.count - 1 && position.exercice == partie.exercices.count - 1 }

    public var suivantDeLaListe: Programme.Exercice? {
        partie.exercices[sur: position.exercice + 1] ?? programme.parties[sur: position.partie + 1]?.exercices.first
    }

    // MARK: Avancer

    /// Passe les temps comptés qui sont écoulés, chacun à son heure exacte.
    public mutating func avancer(a maintenant: Date) {
        guard !enPause else { return }
        while finieLe == nil, let phase {
            let fin = debutPhase.addingTimeInterval(Double(phase.duree))
            guard fin <= maintenant else { return }
            if exercice.phases[sur: position.phase + 1] != nil {
                position.phase += 1
                debutPhase = fin
            } else {
                exerciceSuivant(a: fin)
            }
        }
    }

    public mutating func suivant(a maintenant: Date) {
        guard finieLe == nil else { return }
        reprendre(a: maintenant)
        exerciceSuivant(a: maintenant)
    }

    private mutating func exerciceSuivant(a date: Date) {
        if auDernier {
            finieLe = date
            return
        }
        if position.exercice + 1 < partie.exercices.count {
            position.exercice += 1
        } else {
            position.partie += 1
            position.exercice = 0
            departs = Array(departs.prefix(position.partie)) + [date]
        }
        position.phase = 0
        debutPhase = date
    }

    /// Recommence l'exercice précédent.
    public mutating func precedent(a maintenant: Date) {
        guard finieLe == nil, !auDebut else { return }
        reprendre(a: maintenant)
        if position.exercice > 0 {
            position.exercice -= 1
        } else {
            position.partie -= 1
            position.exercice = partie.exercices.count - 1
        }
        position.phase = 0
        debutPhase = maintenant
    }

    // MARK: Pause

    public mutating func mettreEnPause(a maintenant: Date) {
        avancer(a: maintenant)
        if finieLe == nil, !enPause { pauseLe = maintenant }
    }

    /// Les départs sont décalés du temps de la pause : les décomptes reprennent où ils en étaient.
    public mutating func reprendre(a maintenant: Date) {
        guard let pauseLe else { return }
        let duree = max(0, maintenant.timeIntervalSince(pauseLe))
        debut += duree
        debutPhase += duree
        departs = departs.map { $0 + duree }
        self.pauseLe = nil
    }

    // MARK: Lire

    /// Temps de l'exercice s'il est compté, sinon celui qui reste pour la partie.
    public func decompte(a maintenant: Date) -> Decompte? {
        let date = pauseLe ?? maintenant
        if let phase { return Decompte(secondes: max(0, Self.reste(phase.duree, depuis: debutPhase, a: date)), exercice: true) }
        return partie.duree.map { Decompte(secondes: Self.reste($0, depuis: departs[position.partie], a: date), exercice: false) }
    }

    /// Durée de la séance, pauses déduites.
    public func ecoule(a maintenant: Date) -> Int {
        max(0, Int((finieLe ?? pauseLe ?? maintenant).timeIntervalSince(debut)))
    }

    /// Une seconde entamée compte encore : « 3 » reste affiché une seconde entière.
    private static func reste(_ duree: Int, depuis debut: Date, a date: Date) -> Int {
        Int((Double(duree) - date.timeIntervalSince(debut)).rounded(.up))
    }

    static func minutes(_ s: Int) -> String { String(format: "%d:%02d", s / 60, s % 60) }
}
