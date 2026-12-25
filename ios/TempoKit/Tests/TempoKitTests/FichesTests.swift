import XCTest
@testable import TempoKit

final class FichesTests: XCTestCase {
    private let blesse = Fiche(id: 1, rubrique: .loi, groupe: "Jeu et reprises", titre: "Joueur blessé", texte: """
        Arrêter le jeu si la **blessure** est sérieuse.

        | Situation | Reprise |
        | --- | --- |
        | Gardien blessé | Balle à terre, à l'endroit du ballon |
        | Saignement | — |

        Source : exemple
        """)
    private let main = Fiche(id: 2, rubrique: .loi, groupe: "Fautes et cartons", titre: "La main", texte: "- Main délibérée : coup franc direct\n- Main d'un joueur blessé au sol : appréciation")
    private let blanc = Fiche(id: 3, rubrique: .loi, groupe: "Fautes et cartons", titre: "Carton blanc", texte: "Dix minutes dehors.")

    func testRechercheSansAccentsEtParRacine() {
        let r = Recherche.chercher("blesse", dans: [main, blanc, blesse])
        XCTAssertEqual(r.map(\.id), [1, 2])
        XCTAssertEqual(r[0].extraits, ["Gardien blessé : Balle à terre, à l'endroit du ballon", "Arrêter le jeu si la blessure est sérieuse."])
        XCTAssertEqual(r[0].points, 9)
        XCTAssertEqual(r[1].points, 3)
    }

    func testTousLesMotsDoiventYEtre() {
        XCTAssertEqual(Recherche.chercher("carton blanc", dans: [main, blanc, blesse]).map(\.id), [3])
        XCTAssertTrue(Recherche.chercher("tacle", dans: [main, blanc]).isEmpty)
        XCTAssertTrue(Recherche.chercher("  ", dans: [main]).isEmpty)
    }

    func testLesTitresDeColonnesNeSontPasDesExtraits() {
        XCTAssertEqual(Recherche.chercher("reprise", dans: [blesse])[0].extraits, [])
    }

    func testMotsReperes() {
        let m = Recherche.reperer("blessé", dans: "Une blessure sérieuse")
        XCTAssertEqual(m.map(\.trouve), [false, true, false])
        XCTAssertEqual(m.map(\.texte).joined(), "Une blessure sérieuse")
    }

    func testRangementParGroupe() {
        XCTAssertEqual(GroupeFiches.ranger([main, blesse, blanc]).map(\.nom), ["Fautes et cartons", "Jeu et reprises"])
    }

    func testDeroule() {
        XCTAssertEqual(Etape("H − 1 h 15 : Arrivée au stade", coupEnvoi: "15:00"), Etape(quand: "13:45", quoi: "Arrivée au stade"))
        XCTAssertEqual(Etape("H − 45 : Consignes", coupEnvoi: "15:00").quand, "14:15")
        XCTAssertEqual(Etape("H - 2 h : Départ", coupEnvoi: "01:30").quand, "23:30")
        XCTAssertEqual(Etape("H − 45 : Consignes", coupEnvoi: nil).quand, "H − 45")
        XCTAssertEqual(Etape("H : Coup d'envoi", coupEnvoi: "15:00"), Etape(quand: "H", quoi: "Coup d'envoi"))
        XCTAssertEqual(Etape("Mi-temps : boire", coupEnvoi: "15:00").quand, "Mi-temps")
        XCTAssertEqual(Etape("Saluer les capitaines", coupEnvoi: "15:00"), Etape(quand: "", quoi: "Saluer les capitaines"))
    }

    func testEtapesDUneChecklist() {
        XCTAssertEqual(Fiche(id: 1, rubrique: .avant, titre: "Checklist", texte: "- Sifflet\n\n-  Cartons \nMontre chargée").etapes, ["Sifflet", "Cartons", "Montre chargée"])
    }

    func testDecoupageDuMarkdown() {
        XCTAssertEqual(TexteFiche.decouper(blesse.texte), [
            .paragraphe("Arrêter le jeu si la **blessure** est sérieuse."),
            .tableau(titres: ["Situation", "Reprise"], lignes: [["Gardien blessé", "Balle à terre, à l'endroit du ballon"], ["Saignement", "—"]]),
            .provenance("Source : exemple"),
        ])
        XCTAssertEqual(TexteFiche.decouper("1. Un\n2. Deux\n\n- Trois\nfin"), [
            .liste(["Un", "Deux"], numerotee: true), .liste(["Trois"], numerotee: false), .paragraphe("fin"),
        ])
        // un nombre au début d'une phrase n'est pas une liste
        XCTAssertEqual(TexteFiche.decouper("11 joueurs. Pas plus."), [.paragraphe("11 joueurs. Pas plus.")])
    }

    func testLiens() throws {
        let m = TexteFiche.morceaux("Source : [débrief de la J2 : FFF](https://www.fff.fr/a.html), **p. 3**.")
        XCTAssertEqual(m.map(\.style), [.normal, .lien(try XCTUnwrap(URL(string: "https://www.fff.fr/a.html"))), .normal, .gras, .normal])
        XCTAssertEqual(m[1].texte, "débrief de la J2\u{a0}: FFF")
        // ni http, ni crochets ordinaires
        XCTAssertEqual(TexteFiche.morceaux("[a](http://b.fr) [c] [d](javascript:e)").map(\.style), [.normal])
        let fiche = Fiche(id: 1, rubrique: .loi, titre: "T", texte: "Lire [la circulaire](https://a.fr/b.pdf) avant")
        XCTAssertEqual(Recherche.chercher("circulaire", dans: [fiche])[0].extraits, ["Lire la circulaire avant"])
    }

    func testGrasEtPhrasesDites() {
        let m = TexteFiche.morceaux("Je dis « Capitaine, venez » et **je note**.")
        XCTAssertEqual(m.map(\.style), [.normal, .dite, .normal, .gras, .normal])
        XCTAssertEqual(m[1].texte, "«\u{a0}Capitaine, venez\u{a0}»")
        // en début de ligne et suivie de « : », c'est ce que l'arbitre entend
        XCTAssertEqual(TexteFiche.morceaux("« Y a main ! » : je réponds « Non »").map(\.style), [.normal, .dite])
        XCTAssertEqual(TexteFiche.morceaux("un « jamais fermé").map(\.style), [.normal])
    }
}

private extension Etape {
    init(quand: String, quoi: String) { self.init(quand.isEmpty ? quoi : "\(quand) : \(quoi)", coupEnvoi: nil) }
}
