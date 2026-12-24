import Foundation

/// Match en cours de saisie : nouveau, ou modifié.
public struct FicheMatch: Hashable, Sendable {
    public var date: String
    public var stade = ""
    public var equipeDom = ""
    public var equipeExt = ""
    public var nomDom = ""
    public var nomExt = ""
    public var couleurDom = 0
    public var couleurExt = 4
    public var competition = 0
    public private(set) var categorie = 1
    public var duree = 45
    public var cartonBlanc = true
    public var role = 0
    public var notes = ""
    public var epreuve = ""
    public var scoreDom = ""
    public var scoreExt = ""
    public var indemnite = ""

    /// Demain à 15:00.
    public init(maintenant: Date = Date(), calendrier: Calendar = .current) {
        let demain = calendrier.date(byAdding: .day, value: 1, to: maintenant) ?? maintenant
        date = String(DateMatch.texte(de: demain, calendrier: calendrier).prefix(10)) + "T15:00"
    }

    public init(_ m: Match) {
        date = m.date
        (stade, equipeDom, equipeExt, nomDom, nomExt) = (m.stade, m.equipeDom, m.equipeExt, m.nomDom, m.nomExt)
        (couleurDom, couleurExt, competition, categorie) = (m.couleurDom, m.couleurExt, m.competition, m.categorie)
        (duree, cartonBlanc, role, notes, epreuve) = (m.duree, m.cartonBlanc, m.role, m.notes, m.epreuve)
        scoreDom = m.scoreDom.map(String.init) ?? ""
        scoreExt = m.scoreExt.map(String.init) ?? ""
        indemnite = m.indemnite.map { $0 == $0.rounded() ? String(Int($0)) : Nombres.decimal($0, 2) } ?? ""
    }

    /// La durée suit la catégorie, elle reste modifiable ensuite.
    public mutating func choisir(categorie n: Int) {
        categorie = n
        duree = Regles.dureeParDefaut(categorie: n)
    }

    /// Abréviation affichée sur la montre : 6 caractères au plus, en majuscules.
    public static func abreger(_ texte: String) -> String { String(texte.uppercased().prefix(6)) }

    public var estComplete: Bool {
        [equipeDom, equipeExt].allSatisfy { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
    }

    var corps: Valeur {
        .objet([
            "date": .texte(date), "stade": .texte(stade), "equipe_dom": .texte(equipeDom), "equipe_ext": .texte(equipeExt),
            "nom_dom": .texte(nomDom), "nom_ext": .texte(nomExt), "couleur_dom": .entier(couleurDom), "couleur_ext": .entier(couleurExt),
            "competition": .entier(competition), "categorie": .entier(categorie), "duree": .entier(duree), "carton_blanc": .vrai(cartonBlanc),
            "role": .entier(role), "notes": .texte(notes), "epreuve": .texte(epreuve),
            "score_dom": .texte(scoreDom.isEmpty ? nil : scoreDom), "score_ext": .texte(scoreExt.isEmpty ? nil : scoreExt),
            "indemnite": .texte(indemnite.isEmpty ? nil : indemnite),
        ])
    }
}
