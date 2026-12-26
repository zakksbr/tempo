import Foundation

public enum Rubrique: String, Codable, Sendable {
    case avant, formation, physique, placement, phrase, loi, conseil
    /// Rubrique ajoutée plus tard par le serveur.
    case autre

    public init(from decoder: Decoder) throws {
        self = Rubrique(rawValue: try decoder.singleValueContainer().decode(String.self)) ?? .autre
    }
}

/// Texte de l'arbitre, en Markdown, avec ou sans schéma.
public struct Fiche: Codable, Hashable, Sendable, Identifiable {
    public let id: Int
    public let rubrique: Rubrique
    public let groupe: String
    public let titre: String
    public let texte: String
    public let avecSchema: Bool

    public init(id: Int, rubrique: Rubrique, groupe: String = "", titre: String, texte: String, avecSchema: Bool = false) {
        (self.id, self.rubrique, self.groupe, self.titre, self.texte, self.avecSchema) = (id, rubrique, groupe, titre, texte, avecSchema)
    }

    /// Carte de révision, lue par la recherche comme une fiche.
    public init(carte: Question) { self.init(id: carte.id, rubrique: .autre, groupe: carte.theme, titre: carte.question, texte: carte.explication) }

    /// Une étape par ligne, sans le tiret.
    public var etapes: [String] {
        texte.components(separatedBy: "\n").map { ligne in
            let net = ligne.trimmingCharacters(in: .whitespaces)
            return net.hasPrefix("- ") ? String(net.dropFirst(2)).trimmingCharacters(in: .whitespaces) : net
        }.filter { !$0.isEmpty }
    }
}

public struct GroupeFiches: Hashable, Sendable, Identifiable {
    public let nom: String
    public let fiches: [Fiche]
    public var id: String { nom }

    /// Dans l'ordre d'arrivée des groupes.
    public static func ranger(_ fiches: [Fiche]) -> [GroupeFiches] {
        var ordre: [String] = []
        var parNom: [String: [Fiche]] = [:]
        for f in fiches {
            if parNom[f.groupe] == nil { ordre.append(f.groupe) }
            parNom[f.groupe, default: []].append(f)
        }
        return ordre.map { GroupeFiches(nom: $0, fiches: parNom[$0] ?? []) }
    }
}

// MARK: - Recherche

/// Même recherche que sur le web (`web/src/fiches.js`).
public enum Recherche {
    public struct Trouvee: Hashable, Sendable, Identifiable {
        public let fiche: Fiche
        public let extraits: [String]
        let points: Int
        public var id: Int { fiche.id }
    }

    private static let longueurRacine = 5
    private static let nombreExtraits = 3

    /// Mots en minuscules, sans accents.
    static func mots(_ texte: String) -> [String] {
        texte.decomposedStringWithCanonicalMapping.unicodeScalars
            .filter { !(0x0300...0x036F).contains($0.value) }
            .map { Character($0) }
            .reduce(into: "") { $0.append($1) }
            .lowercased()
            .split { !($0.isASCII && ($0.isLetter || $0.isNumber)) }
            .map(String.init)
    }

    /// Deux mots se trouvent s'ils commencent pareil : « blessé » trouve « blessure ».
    private static func ressemble(_ mot: String, a cherche: String) -> Bool { mot.hasPrefix(cherche.prefix(longueurRacine)) }

    /// Ligne de Markdown -> texte à lire : une ligne de tableau devient une phrase.
    static func enPhrase(_ ligne: String) -> String {
        let net = TexteFiche.sansLien(ligne.replacingOccurrences(of: "**", with: "")).trimmingCharacters(in: .whitespaces)
        guard net.hasPrefix("|") else { return TexteFiche.sansPuce(net) }
        let cellules = net.split(separator: "|").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty && $0 != "—" }
        guard let premiere = cellules.first else { return "" }
        let suite = cellules.dropFirst().joined(separator: ", ")
        return suite.isEmpty ? premiere : "\(premiere) : \(suite)"
    }

    /// Lignes d'une fiche, sans les titres de colonnes.
    private static func phrases(de texte: String) -> [String] {
        let lignes = texte.components(separatedBy: "\n")
        return lignes.indices.compactMap { i in
            let titreDeColonnes = lignes[sur: i + 1]?.hasPrefix("| ---") ?? false
            return titreDeColonnes || !lignes[i].contains(where: \.isLetter) ? nil : enPhrase(lignes[i])
        }
    }

    /// Un mot exact compte plus qu'un début de mot.
    private static func noter(_ texte: String, _ cherches: [String]) -> Int {
        let presents = mots(texte)
        return cherches.reduce(0) { total, c in
            total + (presents.contains(c) ? 3 : presents.contains { ressemble($0, a: c) } ? 1 : 0)
        }
    }

    /// Fiches où figurent tous les mots, les plus proches d'abord.
    public static func chercher(_ demande: String, dans fiches: [Fiche]) -> [Trouvee] {
        let cherches = mots(demande)
        guard !cherches.isEmpty else { return [] }
        let trouvees = fiches.compactMap { fiche -> Trouvee? in
            let presents = mots("\(fiche.titre) \(fiche.texte)")
            guard cherches.allSatisfy({ c in presents.contains { ressemble($0, a: c) } }) else { return nil }
            let lignes = phrases(de: fiche.texte)
                .map { (texte: $0, points: noter($0, cherches)) }
                .filter { $0.points > 0 }
                .trierStable { $0.points > $1.points }
            return Trouvee(fiche: fiche, extraits: lignes.prefix(nombreExtraits).map(\.texte),
                           points: 2 * noter(fiche.titre, cherches) + (lignes.first?.points ?? 0))
        }
        return trouvees.trierStable { $0.points > $1.points }
    }

    /// Partie de Formation où la recherche a trouvé quelque chose.
    public struct Partie: Hashable, Sendable, Identifiable {
        public let nom: String
        public let cartes: Bool
        public let trouvees: [Trouvee]
        public var id: String { nom }
    }

    /// Recherche dans les cartes, puis dans les fautes, les lois, les placements et les phrases.
    public static func partout(_ demande: String, questions: [Question], fiches: [Fiche]) -> [Partie] {
        let rubriques: [(Rubrique, String)] = [(.formation, "Fautes"), (.loi, "Lois"), (.placement, "Placements"), (.phrase, "Phrases")]
        let cartes = Partie(nom: "Cartes", cartes: true, trouvees: chercher(demande, dans: questions.filter(\.estCarte).map(Fiche.init(carte:))))
        let autres = rubriques.map { rubrique, nom in
            Partie(nom: nom, cartes: false, trouvees: chercher(demande, dans: fiches.filter { $0.rubrique == rubrique }))
        }
        return ([cartes] + autres).filter { !$0.trouvees.isEmpty }
    }

    /// Texte découpé en morceaux, avec les mots cherchés repérés.
    public static func reperer(_ demande: String, dans texte: String) -> [(texte: String, trouve: Bool)] {
        let cherches = mots(demande)
        var morceaux: [(texte: String, trouve: Bool)] = []
        for (i, mot) in texte.components(separatedBy: " ").enumerated() {
            let trouve = mots(mot).contains { m in cherches.contains { ressemble(m, a: $0) } }
            morceaux.append((i == 0 ? mot : " \(mot)", trouve))
        }
        return morceaux
    }
}

extension Sequence {
    /// Tri qui garde l'ordre d'arrivée à égalité, comme en JavaScript.
    func trierStable(_ avant: (Element, Element) -> Bool) -> [Element] {
        enumerated().sorted { a, b in
            avant(a.element, b.element) || (!avant(b.element, a.element) && a.offset < b.offset)
        }.map(\.element)
    }
}

// MARK: - Déroulé

/// Étape « H − 45 : Consignes », à l'heure du coup d'envoi.
public struct Etape: Hashable, Sendable {
    public let quand: String
    public let quoi: String

    public init(_ ligne: String, coupEnvoi: String?) {
        guard let coupure = ligne.range(of: " : "), coupure.lowerBound > ligne.startIndex, coupure.upperBound < ligne.endIndex else {
            (quand, quoi) = ("", ligne)
            return
        }
        let repere = String(ligne[..<coupure.lowerBound])
        quoi = String(ligne[coupure.upperBound...])
        let heure = coupEnvoi?.split(separator: ":").compactMap { Int($0) } ?? []
        guard let avant = Self.minutesAvant(repere), heure.count >= 2 else {
            quand = repere
            return
        }
        let minutes = ((heure[0] * 60 + heure[1] - avant) % 1440 + 1440) % 1440
        quand = String(format: "%02d:%02d", minutes / 60, minutes % 60)
    }

    /// « H − 1 h 15 » -> 75, ou nil si ce n'est pas un repère d'avant-match.
    static func minutesAvant(_ repere: String) -> Int? {
        let net = repere.filter { !$0.isWhitespace }
        guard net.hasPrefix("H"), let signe = net.dropFirst().first, signe == "−" || signe == "-" else { return nil }
        let reste = net.dropFirst(2)
        let premier = reste.prefix(while: \.isNumber)
        guard let n = Int(premier) else { return nil }
        let suite = reste.dropFirst(premier.count)
        guard suite.first == "h" else { return n }
        return n * 60 + (Int(suite.dropFirst().prefix(while: \.isNumber)) ?? 0)
    }
}
