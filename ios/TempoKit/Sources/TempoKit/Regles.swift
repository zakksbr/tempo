import Foundation

/// Listes partagées avec le serveur (`server/src/regles.js`) et la montre.
public enum Regles {
    public static let nomsCouleurs = ["Bleu", "Rouge", "Vert", "Jaune", "Orange", "Blanc", "Violet", "Gris"]
    public static let palette = ["#2F80ED", "#EB5757", "#27AE60", "#F2C94C", "#F2994A", "#FFFFFF", "#9B51E0", "#828282"]
    /// Mêmes couleurs, éclaircies pour écrire un nom d'équipe sur fond sombre.
    public static let paletteTexte = ["#5A9BF6", "#F47C7C", "#42BE78", "#F2C94C", "#F2994A", "#FFFFFF", "#B983EA", "#A3A3A8"]
    public static let categories = ["U15 et moins", "U16-U17", "U18-U19", "Seniors"]
    public static let competitions = ["Championnat", "Coupe, prolongations", "Coupe, tirs au but"]
    public static let competitionsCourtes = ["Championnat", "Prolongations", "Tirs au but"]
    public static let roles = ["Central", "Assistant"]
    public static let ressentis = ["Très dur", "Dur", "Moyen", "Bien", "Très bien"]

    public static let themes: [Theme] = [
        Theme(cle: "parole", nom: "Prise de parole"),
        Theme(cle: "discipline", nom: "Discipline"),
        Theme(cle: "placement", nom: "Placement"),
        Theme(cle: "physique", nom: "Physique"),
        Theme(cle: "lecture", nom: "Lecture du jeu"),
        Theme(cle: "sifflet", nom: "Sifflet et gestes"),
        Theme(cle: "assistants", nom: "Assistants"),
        Theme(cle: "organisation", nom: "Organisation"),
    ]

    /// Grille d'observation des jeunes arbitres (JAD), dans l'ordre du rapport.
    public static let criteres: [Critere] = [
        Critere(cle: "endurance", theme: "physique", nom: "Activité, condition physique, endurance"),
        Critere(cle: "rythme", theme: "physique", nom: "Changements de rythme selon le jeu"),
        Critere(cle: "remises", theme: "placement", nom: "Placements sur remises en jeu"),
        Critere(cle: "diagonale", theme: "placement", nom: "Diagonale et anticipation"),
        Critere(cle: "courses", theme: "physique", nom: "Styles de courses (à reculons, aisance)"),
        Critere(cle: "lois", theme: "lecture", nom: "Lois du jeu et exécution des remises en jeu"),
        Critere(cle: "fautes", theme: "lecture", nom: "Détection des fautes"),
        Critere(cle: "avantage", theme: "lecture", nom: "Application de l'avantage"),
        Critere(cle: "lisibilite", theme: "sifflet", nom: "Lisibilité des décisions"),
        Critere(cle: "protection", theme: "lecture", nom: "Protection des joueurs"),
        Critere(cle: "sifflet", theme: "sifflet", nom: "Coup de sifflet net"),
        Critere(cle: "procedures", theme: "organisation", nom: "Procédures des remplacements et des blessés"),
        Critere(cle: "prevention", theme: "discipline", nom: "Prévention, mise en garde"),
        Critere(cle: "delivrance", theme: "discipline", nom: "Procédure de délivrance des sanctions"),
        Critere(cle: "coherence", theme: "discipline", nom: "Sanctions cohérentes et pertinentes"),
        Critere(cle: "autorite", theme: "discipline", nom: "Autorité naturelle"),
        Critere(cle: "collaboration", theme: "assistants", nom: "Collaboration avec les assistants"),
        Critere(cle: "courage", theme: "discipline", nom: "Courage et prises de responsabilités"),
        Critere(cle: "relationnel", theme: "parole", nom: "Relationnel (délégué, dirigeants, capitaines, joueurs)"),
        Critere(cle: "administratif", theme: "organisation", nom: "Devoirs administratifs"),
    ]

    public static func critere(_ cle: String) -> Critere? { criteres.first { $0.cle == cle } }
    public static func theme(_ cle: String) -> Theme? { themes.first { $0.cle == cle } }

    /// Motifs IFAB (Loi 12), dans l'ordre du cahier des charges.
    public static let motifs: [Motif] = [
        Motif(code: "A1", nom: "Retarder la reprise du jeu"),
        Motif(code: "A2", nom: "Manifester sa désapprobation en paroles ou en actes"),
        Motif(code: "A3", nom: "Entrer, revenir sur le terrain ou le quitter sans permission"),
        Motif(code: "A4", nom: "Ne pas respecter la distance requise"),
        Motif(code: "A5", nom: "Enfreindre avec persistance les Lois du Jeu"),
        Motif(code: "A6", nom: "Comportement antisportif"),
        Motif(code: "A7", nom: "Pénétrer dans la zone de visionnage"),
        Motif(code: "A8", nom: "Faire de manière excessive le signe de visionnage"),
        Motif(code: "E1", nom: "Annihiler une occasion de but par une main délibérée"),
        Motif(code: "E2", nom: "Annihiler une occasion de but par une main non délibérée hors de sa surface"),
        Motif(code: "E3", nom: "Annihiler une occasion de but manifeste par une faute"),
        Motif(code: "E4", nom: "Faute grossière"),
        Motif(code: "E5", nom: "Mordre ou cracher sur quelqu'un"),
        Motif(code: "E6", nom: "Acte de brutalité"),
        Motif(code: "E7", nom: "Se couvrir la bouche en s'adressant à un adversaire"),
        Motif(code: "E8", nom: "Propos ou gestes blessants, injurieux ou grossiers"),
        Motif(code: "E9", nom: "Quitter le terrain pour protester"),
        Motif(code: "E10", nom: "Inciter d'autres joueurs à quitter le terrain"),
        Motif(code: "E11", nom: "Second avertissement"),
        Motif(code: "E12", nom: "Pénétrer dans la salle de vidéo"),
    ]

    /// Motifs possibles pour un carton : avertissement, exclusion, ou aucun pour un blanc.
    public static func motifs(pour carton: Carton) -> [Motif] {
        switch carton {
        case .jaune: return motifs.filter { $0.code.hasPrefix("A") }
        case .rouge: return motifs.filter { $0.code.hasPrefix("E") }
        case .blanc: return []
        }
    }

    /// Minutes par période : 40 pour les U15 et en dessous, 45 au-dessus.
    public static func dureeParDefaut(categorie: Int) -> Int { categorie == 0 ? 40 : 45 }
}

public struct Theme: Hashable, Sendable, Identifiable {
    public let cle: String
    public let nom: String
    public var id: String { cle }
}

public struct Critere: Hashable, Sendable, Identifiable {
    public let cle: String
    public let theme: String
    public let nom: String
    public var id: String { cle }
}

public struct Motif: Hashable, Sendable, Identifiable {
    public let code: String
    public let nom: String
    public var id: String { code }
}

public enum Carton: String, Codable, Sendable, CaseIterable, Identifiable {
    case jaune = "J", rouge = "R", blanc = "B"
    public var id: String { rawValue }
    public var nom: String {
        switch self {
        case .jaune: return "Jaune"
        case .rouge: return "Rouge"
        case .blanc: return "Blanc"
        }
    }
}

/// Niveaux 1 à 4 de la grille, comme sur le rapport.
public enum Niveau: Int, Codable, Sendable, CaseIterable, Identifiable {
    case manquement = 1, aAmeliorer, acquis, pointFort
    public var id: Int { rawValue }
    public var nom: String {
        switch self {
        case .manquement: return "Manquement significatif"
        case .aAmeliorer: return "Point à améliorer"
        case .acquis: return "Qualité acquise"
        case .pointFort: return "Point fort"
        }
    }
    public var pluriel: String {
        switch self {
        case .manquement: return "Manquements significatifs"
        case .aAmeliorer: return "Points à améliorer"
        case .acquis: return "Qualités acquises"
        case .pointFort: return "Points forts"
        }
    }
    public var court: String {
        switch self {
        case .manquement: return "Manquement"
        case .aAmeliorer: return "À améliorer"
        case .acquis: return "Acquis"
        case .pointFort: return "Point fort"
        }
    }
}

extension Array {
    /// Élément à cette position, ou nil si elle n'existe pas.
    public subscript(sur position: Int) -> Element? { indices.contains(position) ? self[position] : nil }
}
