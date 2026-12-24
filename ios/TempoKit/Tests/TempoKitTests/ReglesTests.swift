import XCTest
@testable import TempoKit

final class ReglesTests: XCTestCase {
    /// Les listes sont recopiées du serveur : ce test signale une différence dès qu'il change.
    func testMemesListesQueLeServeur() throws {
        let racine = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../../../server/src/regles.js").standardizedFileURL
        guard let source = try? String(contentsOf: racine, encoding: .utf8) else { throw XCTSkip("server/ absent") }
        let js = source.replacingOccurrences(of: "\\'", with: "'")
        for c in Regles.criteres {
            XCTAssertTrue(js.contains("cle: '\(c.cle)', domaine:"), c.cle)
            XCTAssertTrue(js.contains("theme: '\(c.theme)', nom: '\(c.nom)'"), c.nom)
        }
        for t in Regles.themes { XCTAssertTrue(js.contains("{ cle: '\(t.cle)', nom: '\(t.nom)' }"), t.nom) }
        for m in Regles.motifs { XCTAssertTrue(js.contains("\(m.code): '\(m.nom)'") || js.contains("\(m.code): \"\(m.nom)\""), m.nom) }
        for n in Niveau.allCases { XCTAssertTrue(js.contains("nom: '\(n.nom)'"), n.nom) }
        XCTAssertTrue(js.contains("PALETTE = [\(Regles.palette.map { "'\($0)'" }.joined(separator: ", "))]"))
        XCTAssertTrue(js.contains("RESSENTIS = [\(Regles.ressentis.map { "'\($0)'" }.joined(separator: ", "))]"))
        XCTAssertEqual(js.components(separatedBy: "domaine: '").count - 1, Regles.criteres.count)
    }

    func testMotifsSelonLeCarton() {
        XCTAssertEqual(Regles.motifs(pour: .jaune).count, 8)
        XCTAssertEqual(Regles.motifs(pour: .rouge).count, 12)
        XCTAssertTrue(Regles.motifs(pour: .blanc).isEmpty)
    }

    func testDates() throws {
        let d = try XCTUnwrap(DateMatch("2026-12-20T15:00"))
        XCTAssertEqual(d.court, "dim. 20 déc.")
        XCTAssertEqual(d.longue, "Dimanche 20 décembre à 15:00")
        XCTAssertEqual(d.echeance(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier), "aujourd'hui")
        XCTAssertEqual(DateMatch("2027-01-03T10:30")?.echeance(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier), "dans 14 jours")
        XCTAssertNil(DateMatch("2026-12-19T15:00")?.echeance(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier))
        XCTAssertNil(DateMatch("pas une date"))
        XCTAssertNil(DateMatch(""))
    }

    func testMinuitVeutDireHeureInconnue() {
        XCTAssertEqual(DateMatch("2024-02-29T00:00")?.longue, "Jeudi 29 février")
        XCTAssertNil(DateMatch("2024-02-29T00:00")?.heure)
    }

    func testDateDuSelecteur() {
        XCTAssertEqual(DateMatch.texte(de: Exemples.maintenant, calendrier: Exemples.calendrier), "2026-12-20T11:00")
        XCTAssertEqual(DateMatch("2026-12-20T11:00")?.date(calendrier: Exemples.calendrier), Exemples.maintenant)
    }

    func testHorodatages() {
        XCTAssertEqual(Horodatage.court(iso: "2026-12-19T18:58:03.120Z", calendrier: Exemples.calendrier), "19/12 à 19:58")
        XCTAssertEqual(Horodatage.court(iso: nil), "jamais")
        XCTAssertEqual(Horodatage.depuis(Exemples.maintenant, maintenant: Exemples.maintenant + 42), "42 s")
        XCTAssertEqual(Horodatage.depuis(Exemples.maintenant, maintenant: Exemples.maintenant + 187), "3 min 07")
    }

    func testNombres() {
        XCTAssertEqual(Nombres.kilometres(9843), "9,84")
        XCTAssertEqual(Nombres.court(24), "24")
        XCTAssertEqual(Nombres.court(24.63), "24,6")
        XCTAssertEqual(Nombres.accord(1, "question"), "1 question")
        XCTAssertEqual(Nombres.accord(0, "juste"), "0 juste")
    }
}
