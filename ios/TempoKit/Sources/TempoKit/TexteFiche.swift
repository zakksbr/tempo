import Foundation

/// Markdown des fiches : paragraphes, listes, tableaux, gras et liens.
public enum TexteFiche {
    public enum Bloc: Hashable, Sendable {
        case paragraphe(String)
        /// « Source : … », écrit plus discrètement.
        case provenance(String)
        case liste([String], numerotee: Bool)
        /// Sur téléphone, chaque ligne devient un bloc, ses colonnes nommées l'une sous l'autre.
        case tableau(titres: [String], lignes: [[String]])
    }

    /// Façon d'écrire un morceau de texte.
    public enum Style: Hashable, Sendable { case normal, gras, dite, lien(URL) }

    public struct Morceau: Hashable, Sendable {
        public let texte: String
        public let style: Style
    }

    private enum Nature { case tableau, liste, texte }

    private static func nature(_ ligne: String) -> Nature {
        if ligne.hasPrefix("|") { return .tableau }
        return sansPuce(ligne) == ligne ? .texte : .liste
    }

    /// « - texte » ou « 2. texte » -> « texte ».
    static func sansPuce(_ ligne: String) -> String {
        var reste = Substring(ligne)
        if reste.hasPrefix("-") {
            reste = reste.dropFirst()
        } else {
            let chiffres = reste.prefix(while: \.isNumber)
            guard !chiffres.isEmpty, reste.dropFirst(chiffres.count).first == "." else { return ligne }
            reste = reste.dropFirst(chiffres.count + 1)
        }
        guard reste.first?.isWhitespace == true else { return ligne }
        return reste.trimmingCharacters(in: .whitespaces)
    }

    /// Lignes de même nature qui se suivent -> un bloc.
    public static func decouper(_ texte: String) -> [Bloc] {
        var groupes: [(nature: Nature, lignes: [String])] = []
        var suite = false
        for brute in texte.components(separatedBy: "\n") {
            let ligne = brute.trimmingCharacters(in: .whitespaces)
            guard !ligne.isEmpty else { suite = false; continue }
            let sienne = nature(ligne)
            if suite, groupes.last?.nature == sienne { groupes[groupes.count - 1].lignes.append(ligne) } else { groupes.append((sienne, [ligne])) }
            suite = true
        }
        return groupes.map { groupe in
            switch groupe.nature {
            case .tableau: return tableau(groupe.lignes)
            case .liste: return .liste(groupe.lignes.map(sansPuce), numerotee: !groupe.lignes[0].hasPrefix("-"))
            case .texte:
                let entier = groupe.lignes.joined(separator: " ")
                return entier.hasPrefix("Source :") ? .provenance(entier) : .paragraphe(entier)
            }
        }
    }

    private static func cellules(_ ligne: String) -> [String] {
        var net = Substring(ligne)
        if net.hasPrefix("|") { net = net.dropFirst() }
        if net.hasSuffix("|") { net = net.dropLast() }
        return net.split(separator: "|", omittingEmptySubsequences: false).map { $0.trimmingCharacters(in: .whitespaces) }
    }

    private static func tableau(_ lignes: [String]) -> Bloc {
        let toutes = lignes.map(cellules)
        // la deuxième ligne sépare les titres du corps
        return .tableau(titres: toutes[0], lignes: Array(toutes.dropFirst(2)))
    }

    /// Pas de « ni de : seuls en bout de ligne.
    public static func insecable(_ texte: String) -> String {
        var net = texte.replacingOccurrences(of: "« ", with: "«\u{00a0}")
        for signe in ["»", ":", ";", "!", "?"] { net = net.replacingOccurrences(of: " \(signe)", with: "\u{00a0}\(signe)") }
        return net
    }

    /// « [texte](https://…) » -> « texte ».
    static func sansLien(_ texte: String) -> String {
        texte.replacingOccurrences(of: #"\[([^\]]+)\]\(https:[^\s)]+\)"#, with: "$1", options: .regularExpression)
    }

    /// Lien écrit au tout début du texte. En https seulement.
    private static func lien(_ texte: Substring) -> (morceau: Morceau, fin: String.Index)? {
        guard texte.hasPrefix("["), let milieu = texte.range(of: "](https:"), let fin = texte[milieu.upperBound...].firstIndex(of: ")") else { return nil }
        let nom = texte[texte.index(after: texte.startIndex)..<milieu.lowerBound]
        guard !nom.isEmpty, !nom.contains("]"), let url = URL(string: "https:" + texte[milieu.upperBound..<fin]) else { return nil }
        return (Morceau(texte: String(nom), style: .lien(url)), texte.index(after: fin))
    }

    /// Gras, et « ce que dit l'arbitre » distingué du reste. En début de ligne et suivi de « : »,
    /// la phrase est celle que l'arbitre entend.
    public static func morceaux(_ texte: String) -> [Morceau] {
        let net = insecable(texte)
        var sortie: [Morceau] = []
        var normal = ""
        var i = net.startIndex
        func vider() {
            if !normal.isEmpty { sortie.append(Morceau(texte: normal, style: .normal)) }
            normal = ""
        }
        while i < net.endIndex {
            let reste = net[i...]
            if reste.hasPrefix("**"), let fin = net.range(of: "**", range: net.index(i, offsetBy: 2)..<net.endIndex), fin.lowerBound > net.index(i, offsetBy: 2) {
                vider()
                sortie.append(Morceau(texte: String(net[net.index(i, offsetBy: 2)..<fin.lowerBound]), style: .gras))
                i = fin.upperBound
            } else if let (morceau, fin) = lien(reste) {
                vider()
                sortie.append(morceau)
                i = fin
            } else if reste.hasPrefix("«"), let fin = net.range(of: "»", range: i..<net.endIndex) {
                let phrase = String(net[i..<fin.upperBound])
                let entendue = i == net.startIndex && net[fin.upperBound...].hasPrefix("\u{00a0}:")
                if entendue {
                    normal += phrase
                } else {
                    vider()
                    sortie.append(Morceau(texte: phrase, style: .dite))
                }
                i = fin.upperBound
            } else {
                normal.append(net[i])
                i = net.index(after: i)
            }
        }
        vider()
        return sortie
    }
}
