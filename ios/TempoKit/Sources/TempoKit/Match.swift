import Foundation

/// Fiche d'un match, telle que le serveur l'enregistre.
public struct Match: Codable, Hashable, Sendable, Identifiable {
    public let id: Int
    public var date: String
    public var stade: String
    public var equipeDom: String
    public var equipeExt: String
    public var nomDom: String
    public var nomExt: String
    public var couleurDom: Int
    public var couleurExt: Int
    public var competition: Int
    public var categorie: Int
    public var duree: Int
    public var cartonBlanc: Bool
    public var role: Int
    public var notes: String
    public var bilan: String
    public var ressenti: Int?
    public var epreuve: String
    public var scoreDom: Int?
    public var scoreExt: Int?
    public var indemnite: Double?

    enum CodingKeys: String, CodingKey {
        case id, date, stade, competition, categorie, duree, role, notes, bilan, ressenti, epreuve, indemnite
        case equipeDom = "equipe_dom", equipeExt = "equipe_ext", nomDom = "nom_dom", nomExt = "nom_ext"
        case couleurDom = "couleur_dom", couleurExt = "couleur_ext", cartonBlanc = "carton_blanc"
        case scoreDom = "score_dom", scoreExt = "score_ext"
    }

    public var quand: DateMatch? { DateMatch(date) }
    /// Nom complet, ou abréviation si le match a été créé sur la montre.
    public var domicile: String { nomDom.isEmpty ? equipeDom : nomDom }
    public var exterieur: String { nomExt.isEmpty ? equipeExt : nomExt }
    public var affiche: String { "\(domicile) - \(exterieur)" }
    public var estAssistant: Bool { role == 1 }

    public func abreviation(_ equipe: Int) -> String { equipe == 0 ? equipeDom : equipeExt }
    public func nom(_ equipe: Int) -> String { equipe == 0 ? domicile : exterieur }
    public func couleur(_ equipe: Int) -> Int { equipe == 0 ? couleurDom : couleurExt }
}

public enum EtatDebrief: String, Codable, Sendable {
    case aFaire = "a_faire", aValider = "a_valider", fait
    /// Ce qui reste à faire, écrit dans la liste.
    public var rappel: String? {
        switch self {
        case .aFaire: return "débrief à faire"
        case .aValider: return "débrief à valider"
        case .fait: return nil
        }
    }
}

/// Match de la liste, avec ce qui en est affiché sans l'ouvrir.
public struct MatchDeListe: Codable, Hashable, Sendable, Identifiable {
    public let match: Match
    public let debrief: EtatDebrief?
    public let termine: Bool
    public let aVenir: Bool
    public let score: [Int]?
    public var id: Int { match.id }

    enum CodingKeys: String, CodingKey { case debrief, termine, aVenir, score }

    public init(from decoder: Decoder) throws {
        match = try Match(from: decoder)
        let c = try decoder.container(keyedBy: CodingKeys.self)
        debrief = try c.decodeIfPresent(EtatDebrief.self, forKey: .debrief)
        termine = try c.decode(Bool.self, forKey: .termine)
        aVenir = try c.decode(Bool.self, forKey: .aVenir)
        score = try c.decodeIfPresent([Int].self, forKey: .score)
    }

    public func encode(to encoder: Encoder) throws {
        try match.encode(to: encoder)
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encodeIfPresent(debrief, forKey: .debrief)
        try c.encode(termine, forKey: .termine)
        try c.encode(aVenir, forKey: .aVenir)
        try c.encodeIfPresent(score, forKey: .score)
    }

    /// « dim. 20 déc. à 15:00, U16-U17, assistant »
    public var details: String {
        let quand = match.quand.map { d in d.court + (d.heure.map { " à \($0)" } ?? "") } ?? match.date
        return [
            quand,
            Regles.categories[sur: match.categorie],
            match.estAssistant ? "assistant" : nil,
            !aVenir && !termine ? "sans timeline" : nil,
        ].compactMap { $0 }.joined(separator: ", ")
    }
}

extension Array where Element == MatchDeListe {
    /// Le serveur range les matchs du plus ancien au plus récent.
    public var aVenir: [MatchDeListe] { filter(\.aVenir) }
    public var termines: [MatchDeListe] { filter { !$0.aVenir }.reversed() }
    public var prochain: MatchDeListe? { first(where: \.aVenir) }
}

/// Tout ce qu'affiche la page d'un match.
public struct DetailMatch: Codable, Hashable, Sendable {
    public var match: Match
    public var debriefs: [Constat]
    public var notes: [Note]
    public var score: [Int]?
    public var compteRendu: CompteRendu?

    /// Terminé, ou daté d'avant aujourd'hui.
    public func estPasse(maintenant: Date = Date(), calendrier: Calendar = .current) -> Bool {
        compteRendu != nil || (match.quand?.joursAvant(maintenant: maintenant, calendrier: calendrier) ?? 0) < 0
    }
}

/// Ancien constat d'un débrief, rangé par thème.
public struct Constat: Codable, Hashable, Sendable {
    public let match: Int?
    public let theme: String
    public let constat: String
    public let aTravailler: String

    enum CodingKeys: String, CodingKey { case match = "match_id", theme, constat, aTravailler = "a_travailler" }
}

public enum Auteur: String, Codable, Sendable { case propose, arbitre, observateur }

/// Note d'un critère de la grille JAD sur un match.
public struct Note: Codable, Hashable, Sendable {
    public var match: Int?
    public var critere: String
    public var niveau: Niveau
    public var auteur: Auteur
    public var raison: String

    enum CodingKeys: String, CodingKey { case match = "match_id", critere, niveau, auteur, raison }

    public init(match: Int? = nil, critere: String, niveau: Niveau, auteur: Auteur = .arbitre, raison: String = "") {
        (self.match, self.critere, self.niveau, self.auteur, self.raison) = (match, critere, niveau, auteur, raison)
    }
}

public struct CompteRendu: Codable, Hashable, Sendable {
    public let recuLe: String?
    public let corrige: Bool
    public let timeline: [LigneTimeline]
    public let donnees: DonneesMatch
}

public struct DonneesMatch: Codable, Hashable, Sendable {
    public struct Periode: Codable, Hashable, Sendable {
        public let libelle: String
        public let arrets: String?
        public let ta: Int?
    }

    public let periodes: [Periode]
    public let sprints: Int?
    public let vitesseMax: Double?
    public let distanceSprints: Double?
    public let tirsAuBut: [Int]?
    public let distance: Double?
    public let fcMoyenne: Int?
    public let fcMax: Int?
    public let cartons: Int
    public let remplacements: Int
}

/// Libellé et valeur d'une ligne de tableau.
public struct Ligne: Hashable, Sendable, Identifiable {
    public let nom: String
    public let valeur: String
    public var id: String { nom }

    public init(_ nom: String, _ valeur: String) { (self.nom, self.valeur) = (nom, valeur) }
    /// Rien à afficher : pas de ligne.
    public init?(_ nom: String, _ valeur: String?) {
        guard let valeur, !valeur.isEmpty else { return nil }
        self.init(nom, valeur)
    }
}

extension DetailMatch {
    /// Fiche du match et chiffres de l'onglet Résumé.
    public func resume(maintenant: Date = Date(), calendrier: Calendar = .current) -> [Ligne] {
        let m = match
        let jeu = Regles.competitions[sur: m.competition] ?? ""
        let passe = (m.quand?.joursAvant(maintenant: maintenant, calendrier: calendrier) ?? 0) < 0
        var lignes = [
            Ligne("Stade", m.stade as String?),
            Ligne("Compétition", (m.epreuve.isEmpty ? jeu : m.epreuve) as String?),
            Ligne("En cas d'égalité", m.epreuve.isEmpty || m.competition == 0 ? nil : jeu.replacingOccurrences(of: "Coupe, ", with: "")),
            Ligne("Catégorie", Regles.categories[sur: m.categorie]),
            Ligne("Durée", "2 × \(m.duree) min" as String?),
            Ligne("Carton blanc", passe ? nil : m.cartonBlanc ? "Autorisé" : "Non autorisé"),
            Ligne("Rôle", Regles.roles[sur: m.role]),
        ]
        if let d = compteRendu?.donnees {
            lignes += [
                Ligne("Tirs au but", d.tirsAuBut.map { $0.map(String.init).joined(separator: " - ") }),
                Ligne("Cartons", String(d.cartons) as String?),
                Ligne("Changements", String(d.remplacements) as String?),
            ]
            lignes += d.periodes.map { p in
                Ligne("Arrêts, \(p.libelle)", p.arrets.map { a in p.ta.map { "\(a), temps additionnel +\($0)" } ?? a })
            }
        }
        lignes.append(Ligne("Indemnité", m.indemnite.map(Nombres.euros)))
        return lignes.compactMap { $0 }
    }
}

extension DonneesMatch {
    /// Chiffres de la montre, quand le fichier Garmin manque.
    public var physique: [Ligne] {
        [
            Ligne("Distance", distance.map { "\(Nombres.kilometres($0)) km" }),
            Ligne("Cardio moyen", fcMoyenne.map(String.init)),
            Ligne("Cardio max", fcMax.map(String.init)),
            Ligne("Sprints à 18 km/h et plus", sprints.map(String.init)),
            Ligne("Vitesse max", vitesseMax.flatMap { $0 > 0 ? "\(Nombres.court($0)) km/h" : nil }),
            Ligne("Distance en sprint", distanceSprints.map { "\(Int($0.rounded())) m" }),
        ].compactMap { $0 }
    }
}
