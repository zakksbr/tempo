import Foundation
import XCTest
@testable import TempoKit
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

/// Données inventées, au format du serveur.
enum Exemples {
    static func lire<T: Decodable>(_ json: String, _ type: T.Type = T.self) throws -> T {
        try JSONDecoder().decode(T.self, from: Data(json.utf8))
    }

    /// Champs d'un match, sans les accolades, pour y ajouter ceux de la liste.
    static func champs(id: Int = 1, date: String = "2026-12-20T15:00", plus: String = "") -> String {
        """
        "id":\(id),"date":"\(date)","stade":"Stade des Pins","equipe_dom":"PINS","equipe_ext":"LAC","nom_dom":"FC Les Pins","nom_ext":"",
        "couleur_dom":0,"couleur_ext":4,"competition":0,"categorie":1,"duree":45,"carton_blanc":true,"role":0,"notes":"","bilan":"",
        "ressenti":null,"epreuve":"","score_dom":null,"score_ext":null,"indemnite":null,"cree_le":"x","modifie_le":"x"\(plus)
        """
    }

    static func match(id: Int = 1, date: String = "2026-12-20T15:00") throws -> Match { try lire("{\(champs(id: id, date: date))}") }

    static func deListe(id: Int, date: String, aVenir: Bool, termine: Bool = false, debrief: String = "null") throws -> MatchDeListe {
        try lire("{\(champs(id: id, date: date, plus: ",\"aVenir\":\(aVenir),\"termine\":\(termine),\"score\":null,\"debrief\":\(debrief)"))}")
    }

    static let calendrier: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "Europe/Paris")!
        return c
    }()

    /// 20 décembre 2026, 11:00 à Paris.
    static let maintenant = Date(timeIntervalSince1970: 1_797_760_800)
}

/// Faux serveur : rend les réponses prévues et note les demandes reçues.
final class FauxServeur: Transport, @unchecked Sendable {
    struct Recue { let methode: String; let url: String; let jeton: String?; let corps: String }

    private let verrou = NSLock()
    private var prevues: [String: (Int, String)] = [:]
    private var notees: [Recue] = []
    private var enPanne = false

    private func proteger<T>(_ action: () throws -> T) rethrows -> T {
        verrou.lock()
        defer { verrou.unlock() }
        return try action()
    }

    var recues: [Recue] { proteger { notees } }

    func prevoir(_ demande: String, statut: Int = 200, _ corps: String) { proteger { prevues[demande] = (statut, corps) } }
    func couper(_ panne: Bool = true) { proteger { enPanne = panne } }

    func envoyer(_ r: URLRequest) async throws -> (Data, Int) {
        try proteger {
            if enPanne { throw URLError(.notConnectedToInternet) }
            let methode = r.httpMethod ?? "GET"
            notees.append(Recue(methode: methode, url: r.url!.absoluteString, jeton: r.value(forHTTPHeaderField: "Authorization"),
                                corps: r.httpBody.map { String(decoding: $0, as: UTF8.self) } ?? ""))
            guard let (statut, corps) = prevues["\(methode) \(r.url!.path)"] else { return (Data(#"{"erreur":"route inconnue"}"#.utf8), 404) }
            return (Data(corps.utf8), statut)
        }
    }
}

extension Valeur {
    /// JSON aux clés triées, pour comparer.
    var json: String {
        let e = JSONEncoder()
        e.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        return String(decoding: try! e.encode(self), as: UTF8.self)
    }
}
