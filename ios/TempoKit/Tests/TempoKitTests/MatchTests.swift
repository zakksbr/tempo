import XCTest
@testable import TempoKit

final class MatchTests: XCTestCase {
    func testLigneDeListe() throws {
        let m = try Exemples.deListe(id: 3, date: "2026-12-20T15:00", aVenir: false, debrief: "\"a_faire\"")
        XCTAssertEqual(m.match.affiche, "FC Les Pins - LAC")
        XCTAssertEqual(m.details, "dim. 20 déc. à 15:00, U16-U17, sans timeline")
        XCTAssertEqual(m.debrief?.rappel, "débrief à faire")
    }

    func testRangement() throws {
        let matchs = [
            try Exemples.deListe(id: 1, date: "2026-12-05T15:00", aVenir: false, termine: true),
            try Exemples.deListe(id: 2, date: "2026-12-12T15:00", aVenir: false, termine: true),
            try Exemples.deListe(id: 3, date: "2026-12-26T15:00", aVenir: true),
            try Exemples.deListe(id: 4, date: "2027-01-09T15:00", aVenir: true),
        ]
        XCTAssertEqual(matchs.prochain?.id, 3)
        XCTAssertEqual(matchs.termines.map(\.id), [2, 1])
        XCTAssertEqual(matchs.aVenir.map(\.id), [3, 4])
    }

    /// Le cache relit exactement ce que le serveur avait envoyé.
    func testListeRelue() throws {
        let m = try Exemples.deListe(id: 3, date: "2026-12-20T15:00", aVenir: true)
        XCTAssertEqual(try JSONDecoder().decode(MatchDeListe.self, from: JSONEncoder().encode(m)), m)
    }

    private func detail(_ compteRendu: String = "null", score: String = "null") throws -> DetailMatch {
        try Exemples.lire(#"{"match":{\#(Exemples.champs())},"debriefs":[],"notes":[{"critere":"lois","niveau":2,"auteur":"propose","raison":"r"}],"score":\#(score),"compteRendu":\#(compteRendu)}"#)
    }

    private let compteRendu = """
    {"recuLe":"2026-12-20T17:00:00.000Z","corrige":false,"timeline":[
      {"id":1,"min":"12'","type":"but","eq":0,"num":9,"precision":"1-0","score":"1-0","texte":"9 PINS"},
      {"id":2,"min":"23'","type":"carton","eq":1,"num":null,"couleur":"J","motif":"A6","precision":"Comportement antisportif","texte":"LAC"},
      {"min":"45+2","type":"fin","nom":"1re mi-temps","precision":"arrêts 1:52, temps additionnel +2","score":"1-0","texte":"x"},
      {"id":3,"min":"60'","type":"remplacement","eq":0,"num":8,"entrant":14,"texte":"x"},
      {"min":"TAB","type":"tab","texte":"Tirs au but 4-3 · PINS"},
      {"min":"90'","type":"nouveaute","texte":"inconnu"}],
     "donnees":{"periodes":[{"libelle":"1re mi-temps","arrets":"1:52","ta":2},{"libelle":"2e mi-temps","arrets":null,"ta":null}],
      "sprints":12,"vitesseMax":24.3,"distanceSprints":310.4,"tirsAuBut":[4,3],"distance":9843,"fcMoyenne":151,"fcMax":183,"cartons":1,"remplacements":1}}
    """

    func testMatchAVenirPuisPasse() throws {
        let d = try detail()
        XCTAssertFalse(d.estPasse(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier))
        XCTAssertTrue(d.estPasse(maintenant: Exemples.maintenant + 86_400, calendrier: Exemples.calendrier))
        XCTAssertTrue(d.resume(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier).contains(Ligne("Carton blanc", "Autorisé")))
    }

    func testResumeDUnMatchTermine() throws {
        let d = try detail(compteRendu, score: "[1,0]")
        let lignes = d.resume(maintenant: Exemples.maintenant + 86_400, calendrier: Exemples.calendrier)
        XCTAssertEqual(lignes.map(\.nom), ["Stade", "Compétition", "Catégorie", "Durée", "Rôle", "Tirs au but", "Cartons", "Changements", "Arrêts, 1re mi-temps"])
        XCTAssertEqual(lignes.last?.valeur, "1:52, temps additionnel +2")
        XCTAssertEqual(d.compteRendu?.donnees.physique.first, Ligne("Distance", "9,84 km"))
        XCTAssertEqual(d.compteRendu?.donnees.physique.last, Ligne("Distance en sprint", "310 m"))
    }

    func testTimeline() throws {
        let t = try XCTUnwrap(detail(compteRendu).compteRendu).timeline
        XCTAssertEqual(t[2].titrePeriode(derniere: false), "Mi-temps, 1 - 0")
        XCTAssertEqual(t[2].titrePeriode(derniere: true), "Fin du match, 1 - 0")
        XCTAssertEqual(t[2].detailsPeriode, "45+2, arrêts 1:52, temps additionnel +2")
        XCTAssertEqual(t[3].mouvements, "sort 8, entre 14")
        XCTAssertEqual(t.map(\.seCorrige), [true, true, false, true, false, false])
        XCTAssertEqual(t[5].type, .autre)
        XCTAssertEqual(t[0].description(equipes: ["PINS", "LAC"]), "Minute 12, but, numéro 9 de PINS, score 1 à 0")
        XCTAssertEqual(t[1].description(equipes: ["PINS", "LAC"]), "Minute 23, carton jaune, LAC, Comportement antisportif")
    }

    func testEcartDeButs() throws {
        let m = try Exemples.match()
        let t = try XCTUnwrap(detail(compteRendu).compteRendu).timeline
        XCTAssertNil(Timeline.ecart(lignes: t, match: m, score: [1, 0]))
        XCTAssertEqual(Timeline.ecart(lignes: t, match: m, score: [3, 0]), "Score final 3 - 0 : il manque 2 buts de FC Les Pins dans la timeline.")
        XCTAssertEqual(Timeline.ecart(lignes: t, match: m, score: [0, 1]), "Score final 0 - 1 : 1 but de trop pour FC Les Pins, il manque 1 but de LAC dans la timeline.")
    }

    func testSaisieDUnEvenement() throws {
        var e = SaisieEvenement()
        XCTAssertEqual(e.manque, "Choisissez l'équipe")
        e.equipe = 1
        XCTAssertEqual(e.manque, "Minute à remplir")
        (e.minute, e.ajoutees, e.type, e.numero) = ("45", "2", .carton, "6")
        e.motif = "A6"
        XCTAssertNil(e.manque)
        XCTAssertEqual(e.corps.json, #"{"c":"J","eq":1,"min":"45+2","motif":"A6","num":6,"type":"carton"}"#)
        e.carton = .blanc
        XCTAssertEqual(e.corps.json, #"{"c":"B","eq":1,"min":"45+2","motif":null,"num":6,"type":"carton"}"#)
    }

    func testCorrectionReprendLaLigne() {
        let e = SaisieEvenement(LigneTimeline(id: 4, min: "90+3'", type: .remplacement, eq: 0, num: 8, entrant: 14))
        XCTAssertEqual([e.minute, e.ajoutees, e.numero, e.entrant], ["90", "3", "8", "14"])
        XCTAssertEqual(e.titre, "Corriger le changement")
    }

    func testFicheDeMatch() throws {
        var f = FicheMatch(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier)
        XCTAssertEqual(f.date, "2026-12-21T15:00")
        XCTAssertFalse(f.estComplete)
        f.choisir(categorie: 0)
        XCTAssertEqual(f.duree, 40)
        (f.equipeDom, f.equipeExt) = (FicheMatch.abreger("taillan"), "LAC")
        XCTAssertEqual(f.equipeDom, "TAILLA")
        XCTAssertTrue(f.estComplete)
        // un champ vidé est envoyé nul, pour être effacé
        XCTAssertTrue(f.corps.json.contains(#""indemnite":null"#))
        XCTAssertTrue(f.corps.json.contains(#""score_dom":null"#))
        XCTAssertEqual(FicheMatch(try Exemples.match()).nomDom, "FC Les Pins")
    }
}
