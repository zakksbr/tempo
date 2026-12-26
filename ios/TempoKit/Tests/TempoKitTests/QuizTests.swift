import XCTest
@testable import TempoKit

/// Hasard répétable.
struct HasardFixe: RandomNumberGenerator {
    var graine: UInt64
    mutating func next() -> UInt64 {
        graine = graine &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
        return graine
    }
}

final class QuizTests: XCTestCase {
    private func question(_ id: Int, theme: String = "Hors-jeu", juste: Bool? = nil, le: String? = nil, choix: [String] = ["bon", "a", "b"]) throws -> Question {
        let liste = choix.map { "\"\($0)\"" }.joined(separator: ",")
        return try Exemples.lire("""
        {"id":\(id),"theme":"\(theme)","question":"Q\(id)","choix":[\(liste)],"explication":"e","source":"s","ordre":0,"video":"","debut":0,"arret":0,
         "juste":\(juste.map(String.init) ?? "null"),"le":\(le.map { "\"\($0)\"" } ?? "null")}
        """)
    }

    func testUneMoitieDeRatees() throws {
        let toutes = try (1...8).map { try question($0, juste: false) } + (9...30).map { try question($0) }
        for graine in 1...20 {
            var h = HasardFixe(graine: UInt64(graine))
            let serie = Quiz.composer(toutes, hasard: &h)
            XCTAssertEqual(serie.count, 10)
            XCTAssertEqual(serie.filter { $0.question.juste == false }.count, 5)
            XCTAssertEqual(Set(serie.map(\.id)).count, 10)
        }
    }

    func testPlusDeRateesSIlNYARienDAutre() throws {
        let toutes = try (1...12).map { try question($0, juste: false) } + [question(13)]
        XCTAssertEqual(Quiz.composer(toutes).filter { $0.question.juste == false }.count, 9)
        XCTAssertEqual(Quiz.composer(try (1...3).map { try question($0) }).count, 3)
        XCTAssertTrue(Quiz.composer([]).isEmpty)
    }

    func testReussiesLesPlusAnciennesDAbord() throws {
        let toutes = try [question(1, juste: true, le: "2026-12-03"), question(2, juste: true, le: "2026-12-01"), question(3, juste: true, le: "2026-12-02")]
        XCTAssertEqual(Set(Quiz.composer(toutes, taille: 2).map(\.id)), [2, 3])
    }

    func testLeBonChoixResteConnuUneFoisMelange() throws {
        let q = try question(1, choix: ["bon", "a", "b", "c"])
        for p in (0..<10).flatMap({ _ in Quiz.preparer([q]) }) {
            XCTAssertEqual(p.bonne, "bon")
            XCTAssertEqual(Set(p.choix), ["bon", "a", "b", "c"])
        }
        XCTAssertNil(Quiz.preparer([try question(2, choix: [])])[0].bonne)
    }

    func testBilanParTheme() throws {
        let t = Quiz.parTheme(try [question(1, juste: true), question(2, theme: "Main"), question(3, juste: false)])
        XCTAssertEqual(t.map(\.nom), ["Hors-jeu", "Main"])
        XCTAssertEqual(t.map { $0.bilan("question") }, ["1 juste sur 2", "1 question"])
    }

    func testDeroulementDUneSerie() throws {
        var s = Serie(Quiz.preparer(try [question(1), question(2)]))
        XCTAssertEqual(s.avancee, "1 sur 2")
        s.noter(true)
        s.suivante()
        XCTAssertTrue(s.estDerniere)
        s.noter(false)
        s.suivante()
        XCTAssertTrue(s.estFinie)
        XCTAssertNil(s.courante)
        XCTAssertEqual(s.score, "1 juste sur 2")
        XCTAssertEqual(s.ratees.count, 1)
    }

    func testDelai() {
        XCTAssertEqual(Quiz.delai(depuis: Exemples.maintenant, maintenant: Exemples.maintenant + 3.6), "Répondu en 4 s. La FFF en laisse 5.")
        XCTAssertEqual(Quiz.delai(depuis: Exemples.maintenant, maintenant: Exemples.maintenant + 3.6, faute: true), "Répondu en 4 s.")
    }

    // MARK: Cartes de révision

    private func carte(_ id: Int, _ theme: String, groupe: String? = "Les fautes", juste: Bool? = nil, texte: String = "Au bas de l'aisselle.") throws -> Question {
        try Exemples.lire(#"{"id":\#(id),"theme":"\#(theme)","question":"Carte \#(id)","choix":[],"explication":"\#(texte)","source":"s","video":"","debut":0,"arret":0,"juste":\#(juste.map(String.init) ?? "null"),"le":null\#(groupe.map { #","groupe":"\#($0)""# } ?? "")}"#)
    }

    func testCartesRangeesParRayonEtPaquet() throws {
        let cartes = try [carte(1, "Main", juste: true), carte(2, "Tacles"), carte(3, "Pénalty", groupe: "Les reprises"), carte(4, "Main", juste: false)]
        XCTAssertEqual(Quiz.parGroupe(cartes).map(\.nom), ["Les fautes", "Les reprises"])
        XCTAssertEqual(Quiz.parTheme(Quiz.parGroupe(cartes)[0].questions).map { $0.bilan("carte", juste: "sue") }, ["1 sue sur 2", "1 carte"])
        XCTAssertEqual(Quiz.entier(cartes).count, 4)
        XCTAssertFalse(try carte(5, "Main", groupe: "").estCarte)
        XCTAssertFalse(try carte(5, "Main", groupe: nil).estCarte)
        var serie = Serie(Quiz.entier(cartes))
        serie.noter(true)
        XCTAssertEqual(serie.score, "1 sue sur 4")
    }

    func testRecherchePartout() throws {
        let questions = try [carte(1, "Main"), carte(2, "Quiz", groupe: "", texte: "Aisselle, au quiz."), carte(3, "Tacles", texte: "Rien.")]
        let fiches = [Fiche(id: 7, rubrique: .loi, titre: "La main", texte: "Le bras s'arrête à l'aisselle."), Fiche(id: 8, rubrique: .conseil, titre: "Aisselle", texte: "Conseil")]
        let parties = Recherche.partout("aisselle", questions: questions, fiches: fiches)
        XCTAssertEqual(parties.map(\.nom), ["Cartes", "Lois"])
        XCTAssertEqual(parties.map { $0.trouvees.map(\.id) }, [[1], [7]])
        XCTAssertTrue(Recherche.partout("zzz", questions: questions, fiches: fiches).isEmpty)
    }

    // MARK: Fautes à juger

    private static let sanctions = ["Je laisse jouer", "Pénalty", "Pénalty et jaune", "Pénalty et rouge", "Simulation : coup franc indirect et jaune"]

    private func faute(_ id: Int, bonne: String, choisi: String? = nil) throws -> Question {
        let choix = ([bonne] + Self.sanctions.filter { $0 != bonne }).map { "\"\($0)\"" }.joined(separator: ",")
        let reponse = choisi.map { "\"\($0)\"" }
        return try Exemples.lire(#"{"id":\#(id),"theme":"Main","question":"Q","choix":[\#(choix)],"explication":"e","source":"s","video":"v","debut":0,"arret":9,"juste":\#(choisi.map { String($0 == bonne) } ?? "null"),"le":null,"formation":true,"choisi":\#(reponse ?? "\"\"")}"#)
    }

    func testLesSanctionsRestentDansLOrdre() throws {
        for bonne in Self.sanctions {
            let posee = Quiz.preparer([try faute(1, bonne: bonne)])[0]
            XCTAssertEqual(posee.choix, Self.sanctions)
            XCTAssertEqual(posee.bonne, bonne)
        }
    }

    func testBilanDesFautes() throws {
        let toutes = try [
            faute(1, bonne: "Pénalty", choisi: "Je laisse jouer"), faute(2, bonne: "Pénalty", choisi: Self.sanctions[4]),
            faute(3, bonne: "Je laisse jouer", choisi: "Pénalty et jaune"), faute(4, bonne: "Pénalty et rouge", choisi: "Pénalty et jaune"),
            faute(5, bonne: "Pénalty", choisi: "Pénalty"), faute(6, bonne: "Pénalty"),
        ]
        XCTAssertEqual(BilanFautes(toutes).phrase, "5 actions jugées : 2 fautes manquées, 1 sifflée à tort, 1 sanction à revoir.")
        XCTAssertEqual(BilanFautes([toutes[4]]).phrase, "1 action jugée : tout est juste.")
        XCTAssertNil(BilanFautes([toutes[5]]).phrase)
    }

    func testQuestionGardeeAvantLesFautes() throws {
        XCTAssertFalse(try question(1).estFauteAJuger)
    }
}
