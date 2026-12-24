import Foundation

/// Position en mètres (vers l'est, vers le nord) ou sur le terrain (le long, en travers).
public struct Point: Hashable, Sendable {
    public var x: Double
    public var y: Double
    public init(_ x: Double, _ y: Double) { (self.x, self.y) = (x, y) }
}

/// Terrain vu de dessus : centre en mètres, `angle` de la longueur en degrés depuis l'est.
public struct Terrain: Codable, Hashable, Sendable {
    public var x: Double
    public var y: Double
    public var angle: Double
    public var longueur: Double
    public var largeur: Double

    public init(x: Double, y: Double, angle: Double, longueur: Double, largeur: Double) {
        (self.x, self.y, self.angle, self.longueur, self.largeur) = (x, y, angle, longueur, largeur)
    }

    private var direction: (c: Double, s: Double) { (cos(angle * .pi / 180), sin(angle * .pi / 180)) }

    /// Mètres (est, nord) -> le long et en travers, depuis le coin en haut à gauche du dessin.
    public func place(_ p: Point) -> Point {
        let (c, s) = direction
        let (dx, dy) = (p.x - x, p.y - y)
        return Point(dx * c + dy * s + longueur / 2, largeur / 2 - (dy * c - dx * s))
    }

    /// Déplacé de `long` mètres vers la droite du dessin et de `travers` vers le haut.
    public func deplace(long: Double, travers: Double) -> Terrain {
        let (c, s) = direction
        var t = self
        t.x += long * c - travers * s
        t.y += long * s + travers * c
        return t
    }

    private static let directions = ["est", "nord-est", "nord", "nord-ouest", "ouest", "sud-ouest", "sud", "sud-est"]

    /// Direction de la droite du dessin : « Le nord-est est à droite », « L'ouest est à droite ».
    public var orientation: String {
        let tour = (angle.truncatingRemainder(dividingBy: 360) + 360).truncatingRemainder(dividingBy: 360)
        let nom = Self.directions[Int((tour / 45).rounded()) % 8]
        return "\(["est", "ouest"].contains(nom) ? "L'" : "Le ")\(nom) est à droite"
    }

    /// Football à 11 ou terrain réduit : dimensions des surfaces, en mètres.
    public var surfaces: (profondeur: Double, largeur: Double, but: Double, largeurBut: Double, rond: Double) {
        longueur < 90 ? (13, 26, 0, 0, 6) : (16.5, 40.32, 5.5, 18.32, 9.15)
    }
}

/// Analyse du fichier Garmin (`GET /api/matchs/:id/physique`).
public struct Physique: Codable, Hashable, Sendable {
    public struct Heures: Codable, Hashable, Sendable {
        public var debut: String
        public var fin: String
        public init(debut: String, fin: String) { (self.debut, self.fin) = (debut, fin) }

        /// « 15h00 », « 15:00 » ou « 9:05:07 » -> « 15:00:00 », « 09:05:07 ». Nil si ce n'est pas une heure.
        public static func lire(_ saisie: String) -> String? {
            let nombres = saisie.trimmingCharacters(in: .whitespaces).lowercased().replacingOccurrences(of: "h", with: ":")
                .split(separator: ":", omittingEmptySubsequences: false).map { Int($0) }
            guard (2...3).contains(nombres.count), let h = nombres[0], let m = nombres[1], let s = nombres.count == 3 ? nombres[2] : 0,
                  (0..<24).contains(h), (0..<60).contains(m), (0..<60).contains(s) else { return nil }
            return String(format: "%02d:%02d:%02d", h, m, s)
        }
    }

    public struct Chiffres: Codable, Hashable, Sendable {
        public let distance: Double
        public let hauteIntensite: Double
        public let courses: Int
        public let vitesseMax: Double
        public let fcMoyenne: Int?
        public let fcMax: Int?
        public let couloirCentral: Int?
    }

    public struct Course: Codable, Hashable, Sendable {
        public let periode: Int
        public let minute: Int
        public let vitesse: Double
        public let trace: [[Double]]
        public var points: [Point] { trace.compactMap { $0.count == 2 ? Point($0[0], $0[1]) : nil } }
        public var allure: Allure { Allure(vitesse) }
    }

    /// Couleur d'une course, d'après sa vitesse.
    public enum Allure: Int, Sendable, CaseIterable, Identifiable {
        case quinze = 15, dixHuit = 18, vingtEtUn = 21
        public var id: Int { rawValue }
        init(_ kmh: Double) { self = kmh >= 21 ? .vingtEtUn : kmh >= 18 ? .dixHuit : .quinze }
    }

    public struct Tranche: Codable, Hashable, Sendable {
        public let periode: Int
        public let minute: Int
        public let metres: Double
    }

    public struct Evenement: Codable, Hashable, Sendable {
        public let type: TypeLigne
        public let couleur: Carton?
        public let eq: Int?
        public let num: Int?
        public let minute: String
        public let place: [Double]
        public var point: Point? { place.count == 2 ? Point(place[0], place[1]) : nil }
    }

    public let fichier: String
    public let periodes: [Heures]
    public let enregistrement: Heures
    public let evenements: [Evenement]
    public let terrain: Terrain
    public let parPeriode: [Chiffres]
    public let total: Chiffres
    /// Est, nord, secondes passées, période.
    public let positions: [[Double]]
    public let courses: [Course]
    public let tranches: [Tranche]

    public static let nomsPeriodes = ["1re mi-temps", "2e mi-temps", "1re prolongation", "2e prolongation"]
    public static let nomsCourts = ["1re", "2e", "1re prol.", "2e prol."]

    /// Période nil : tout le match.
    public func positions(periode: Int?) -> [[Double]] {
        guard let periode else { return positions }
        return positions.filter { $0.count == 4 && Int($0[3]) == periode }
    }

    public func courses(periode: Int?) -> [Course] {
        guard let periode else { return courses }
        return courses.filter { $0.periode == periode }
    }

    /// Une tranche entamée dans le temps additionnel et vide n'apporte rien.
    public func tranchesUtiles(minutesParPeriode: Int) -> [Tranche] {
        tranches.filter { $0.metres > 0 || $0.minute < ($0.periode + 1) * minutesParPeriode }
    }

    /// Ligne du tableau : une valeur pour le match entier, puis une par période.
    public struct LigneTableau: Hashable, Sendable, Identifiable {
        public let nom: String
        public let valeurs: [String]
        public var id: String { nom }
    }

    private var colonnes: [Chiffres] { parPeriode.count > 1 ? [total] + parPeriode : [total] }

    public var titres: [String] { ["Match"] + Self.nomsCourts.prefix(colonnes.count - 1) }

    public var tableau: [LigneTableau] {
        func ligne(_ nom: String, _ valeur: (Chiffres) -> String?) -> LigneTableau { LigneTableau(nom: nom, valeurs: colonnes.map { valeur($0) ?? "-" }) }
        return [
            ligne("Distance (km)") { Nombres.kilometres($0.distance) },
            ligne("Plus de 18 km/h (m)") { String(Int($0.hauteIntensite)) },
            ligne("Courses rapides") { String($0.courses) },
            ligne("Vitesse max (km/h)") { Nombres.court($0.vitesseMax) },
            ligne("Cardio moyen") { $0.fcMoyenne.map(String.init) },
            ligne("Cardio max") { $0.fcMax.map(String.init) },
            ligne("Couloir central (%)") { $0.couloirCentral.map(String.init) },
        ]
    }

}

/// Réponse du serveur : une analyse, rien (`null`), ou un fichier sans aucun point pendant le match.
public struct AnalysePhysique: Decodable, Hashable, Sendable {
    public let physique: Physique?
    /// Nom du fichier reçu, même s'il n'a rien donné.
    public let fichier: String?

    private enum CodingKeys: String, CodingKey { case fichier, terrain }

    public init(from decoder: Decoder) throws {
        if try decoder.singleValueContainer().decodeNil() {
            (physique, fichier) = (nil, nil)
            return
        }
        let c = try decoder.container(keyedBy: CodingKeys.self)
        fichier = try c.decode(String.self, forKey: .fichier)
        physique = c.contains(.terrain) ? try Physique(from: decoder) : nil
    }
}

/// Corrections à la main : position du terrain et vraies heures de jeu.
public struct ReglagesPhysique: Hashable, Sendable {
    public var angle: Double
    public var long = 0.0
    public var travers = 0.0
    public var longueur: Double
    public var largeur: Double
    public var periodes: [Physique.Heures]
    private let depart: Terrain

    public init(_ physique: Physique) {
        depart = physique.terrain
        angle = depart.angle.rounded()
        longueur = depart.longueur.rounded()
        largeur = depart.largeur.rounded()
        periodes = physique.periodes
    }

    public var terrain: Terrain {
        var t = depart
        (t.angle, t.longueur, t.largeur) = (angle, longueur, largeur)
        return t.deplace(long: long, travers: travers)
    }

    /// Vrai si toutes les heures se lisent.
    public var sontValables: Bool { periodes.allSatisfy { Physique.Heures.lire($0.debut) != nil && Physique.Heures.lire($0.fin) != nil } }

    var corps: Valeur {
        let t = terrain
        return .objet([
            "terrain": .objet(["x": .decimal(t.x), "y": .decimal(t.y), "angle": .decimal(t.angle), "longueur": .decimal(t.longueur), "largeur": .decimal(t.largeur)]),
            "periodes": .liste(periodes.map { .objet(["debut": .texte(Physique.Heures.lire($0.debut) ?? $0.debut), "fin": .texte(Physique.Heures.lire($0.fin) ?? $0.fin)]) }),
        ])
    }
}
