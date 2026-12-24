import Foundation

/// Date d'un match, à l'heure de Paris et sans fuseau : « 2026-12-20T15:00 ».
public struct DateMatch: Hashable, Sendable {
    public let texte: String
    public let annee: Int
    public let mois: Int
    public let jour: Int
    /// « 15:00 », ou nil si l'heure n'est pas connue (minuit).
    public let heure: String?

    public init?(_ texte: String) {
        let morceaux = texte.split(separator: "T", omittingEmptySubsequences: false)
        let date = morceaux[0].split(separator: "-").compactMap { Int($0) }
        guard date.count == 3, (1...12).contains(date[1]), (1...31).contains(date[2]) else { return nil }
        self.texte = texte
        (annee, mois, jour) = (date[0], date[1], date[2])
        let h = morceaux.count > 1 ? String(morceaux[1].prefix(5)) : "00:00"
        heure = h == "00:00" ? nil : h
    }

    private static let jours = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."]
    private static let joursLongs = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"]
    private static let moisCourts = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
    private static let moisLongs = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]

    /// Jours depuis le 1er janvier 1970, dans le calendrier grégorien.
    private static func rang(_ annee: Int, _ mois: Int, _ jour: Int) -> Int {
        let a = mois <= 2 ? annee - 1 : annee
        let ere = (a >= 0 ? a : a - 399) / 400
        let anneeDansEre = a - ere * 400
        let jourAnnee = (153 * (mois + (mois > 2 ? -3 : 9)) + 2) / 5 + jour - 1
        return ere * 146_097 + anneeDansEre * 365 + anneeDansEre / 4 - anneeDansEre / 100 + jourAnnee - 719_468
    }

    private var rang: Int { Self.rang(annee, mois, jour) }
    private var semaine: Int { ((rang + 4) % 7 + 7) % 7 }

    /// « dim. 20 déc. »
    public var court: String { "\(Self.jours[semaine]) \(jour) \(Self.moisCourts[mois - 1])" }

    /// « Dimanche 20 décembre à 15:00 », sans l'heure si elle n'est pas connue.
    public var longue: String {
        "\(Self.joursLongs[semaine]) \(jour) \(Self.moisLongs[mois - 1])" + (heure.map { " à \($0)" } ?? "")
    }

    /// Jours entre aujourd'hui et cette date, négatif si elle est passée.
    public func joursAvant(maintenant: Date = Date(), calendrier: Calendar = .current) -> Int {
        let c = calendrier.dateComponents([.year, .month, .day], from: maintenant)
        return rang - Self.rang(c.year ?? 1970, c.month ?? 1, c.day ?? 1)
    }

    /// « aujourd'hui », « demain », « dans 3 jours », ou nil si la date est passée.
    public func echeance(maintenant: Date = Date(), calendrier: Calendar = .current) -> String? {
        switch joursAvant(maintenant: maintenant, calendrier: calendrier) {
        case ..<0: return nil
        case 0: return "aujourd'hui"
        case 1: return "demain"
        case let n: return "dans \(n) jours"
        }
    }

    /// Date choisie dans un sélecteur -> format du serveur.
    public static func texte(de date: Date, calendrier: Calendar = .current) -> String {
        let c = calendrier.dateComponents([.year, .month, .day, .hour, .minute], from: date)
        return String(format: "%04d-%02d-%02dT%02d:%02d", c.year ?? 1970, c.month ?? 1, c.day ?? 1, c.hour ?? 0, c.minute ?? 0)
    }

    /// Même jour et même heure, pour un sélecteur de date.
    public func date(calendrier: Calendar = .current) -> Date? {
        let h = (heure ?? "00:00").split(separator: ":").compactMap { Int($0) }
        return calendrier.date(from: DateComponents(year: annee, month: mois, day: jour, hour: h[sur: 0], minute: h[sur: 1]))
    }
}

public enum Horodatage {
    /// Instant ISO du serveur, avec ou sans millisecondes.
    public static func lire(_ iso: String?) -> Date? {
        guard let iso else { return nil }
        let format = ISO8601DateFormatter()
        format.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = format.date(from: iso) { return date }
        format.formatOptions = [.withInternetDateTime]
        return format.date(from: iso)
    }

    /// « 19/12 à 19:58 »
    public static func court(_ date: Date, calendrier: Calendar = .current) -> String {
        let c = calendrier.dateComponents([.month, .day, .hour, .minute], from: date)
        return String(format: "%02d/%02d à %02d:%02d", c.day ?? 1, c.month ?? 1, c.hour ?? 0, c.minute ?? 0)
    }

    public static func court(iso: String?, calendrier: Calendar = .current) -> String {
        lire(iso).map { court($0, calendrier: calendrier) } ?? "jamais"
    }

    /// Temps écoulé : « 42 s », « 3 min 07 ».
    public static func depuis(_ debut: Date, maintenant: Date = Date()) -> String {
        let s = max(0, Int(maintenant.timeIntervalSince(debut).rounded()))
        return s < 60 ? "\(s) s" : String(format: "%d min %02d", s / 60, s % 60)
    }
}
