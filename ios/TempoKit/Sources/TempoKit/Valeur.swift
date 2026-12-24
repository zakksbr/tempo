import Foundation

/// Corps JSON d'une demande. `nul` est écrit : pour le serveur, un champ nul efface, un champ absent garde.
public enum Valeur: Encodable, Hashable, Sendable {
    case nul
    case vrai(Bool)
    case entierSur(Int)
    case decimal(Double)
    case chaine(String)
    case liste([Valeur])
    case objet([String: Valeur])

    static func texte(_ t: String?) -> Valeur { t.map(Valeur.chaine) ?? .nul }
    static func entier(_ n: Int?) -> Valeur { n.map(Valeur.entierSur) ?? .nul }
    static func nombre(_ n: Double?) -> Valeur { n.map(Valeur.decimal) ?? .nul }

    public func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        switch self {
        case .nul: try c.encodeNil()
        case .vrai(let v): try c.encode(v)
        case .entierSur(let v): try c.encode(v)
        case .decimal(let v): try c.encode(v)
        case .chaine(let v): try c.encode(v)
        case .liste(let v): try c.encode(v)
        case .objet(let v): try c.encode(v)
        }
    }
}
