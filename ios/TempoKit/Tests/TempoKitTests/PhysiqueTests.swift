import XCTest
@testable import TempoKit

final class PhysiqueTests: XCTestCase {
    private let terrain = Terrain(x: 10, y: -5, angle: 30, longueur: 105, largeur: 68)

    func testLeCentreDuTerrainEstAuMilieuDuDessin() {
        let p = terrain.place(Point(10, -5))
        XCTAssertEqual(p.x, 52.5, accuracy: 1e-9)
        XCTAssertEqual(p.y, 34, accuracy: 1e-9)
    }

    func testDeplacerLeTerrainDecaleLesPositionsDeLAutreCote() {
        let avant = terrain.place(Point(20, 12))
        let apres = terrain.deplace(long: 4, travers: 3).place(Point(20, 12))
        XCTAssertEqual(apres.x, avant.x - 4, accuracy: 1e-9)
        XCTAssertEqual(apres.y, avant.y + 3, accuracy: 1e-9)
    }

    func testOrientation() {
        XCTAssertEqual(terrain.orientation, "Le nord-est est à droite")
        XCTAssertEqual(Terrain(x: 0, y: 0, angle: -90, longueur: 105, largeur: 68).orientation, "Le sud est à droite")
        XCTAssertEqual(Terrain(x: 0, y: 0, angle: 350, longueur: 105, largeur: 68).orientation, "L'est est à droite")
    }

    private func physique() throws -> Physique {
        let chiffres = #"{"distance":4900,"hauteIntensite":320,"courses":9,"vitesseMax":24,"fcMoyenne":150,"fcMax":null,"couloirCentral":41}"#
        return try Exemples.lire("""
        {"fichier":"a.tcx","periodes":[{"debut":"15:00:10","fin":"15:46:00"},{"debut":"16:01:00","fin":"16:48:30"}],
         "enregistrement":{"debut":"14:55:00","fin":"16:50:00"},"origine":{"lat":0,"lon":0},"terrain":{"x":1.5,"y":2,"angle":12.4,"longueur":105,"largeur":68},"terrainEstime":true,
         "evenements":[{"type":"carton","couleur":"J","eq":1,"num":6,"minute":"23","place":[3,4]}],
         "parPeriode":[\(chiffres),\(chiffres)],"total":{"distance":9843,"hauteIntensite":640,"courses":18,"vitesseMax":24.6,"fcMoyenne":151,"fcMax":183,"couloirCentral":null},
         "positions":[[0,0,1,0],[1,1,1,0],[5,5,1,1]],
         "courses":[{"periode":0,"minute":12,"vitesse":21.3,"trace":[[0,0],[5,5]]},{"periode":1,"minute":50,"vitesse":17.9,"trace":[[0,0],[5,5]]}],
         "tranches":[{"periode":0,"minute":0,"metres":120},{"periode":0,"minute":45,"metres":0},{"periode":1,"minute":45,"metres":0},{"periode":1,"minute":90,"metres":12}]}
        """)
    }

    func testTableau() throws {
        let p = try physique()
        let t = p.tableau
        XCTAssertEqual(p.titres, ["Match", "1re", "2e"])
        XCTAssertEqual(t[0].valeurs, ["9,84", "4,90", "4,90"])
        XCTAssertEqual(t[3].valeurs, ["24,6", "24", "24"])
        XCTAssertEqual(t[5].valeurs, ["183", "-", "-"])
    }

    func testParPeriode() throws {
        let p = try physique()
        XCTAssertEqual(p.positions(periode: nil).count, 3)
        XCTAssertEqual(p.positions(periode: 1).count, 1)
        XCTAssertEqual(p.courses(periode: 0).map(\.allure), [.vingtEtUn])
        XCTAssertEqual(p.courses(periode: 1).map(\.allure), [.quinze])
        // la tranche vide du temps additionnel de la 1re période disparaît
        XCTAssertEqual(p.tranchesUtiles(minutesParPeriode: 45).map(\.minute), [0, 45, 90])
    }

    func testSansFichierLeServeurRepondNull() throws {
        let rien: AnalysePhysique = try Client.lire(Data("null".utf8))
        XCTAssertNil(rien.physique)
        XCTAssertNil(rien.fichier)
    }

    func testFichierHorsDuMatch() throws {
        let a: AnalysePhysique = try Client.lire(Data(#"{"fichier":"x.gpx","periodes":[],"enregistrement":{"debut":"14:50:00","fin":"15:00:10"},"evenements":[]}"#.utf8))
        XCTAssertEqual(a.fichier, "x.gpx")
        XCTAssertNil(a.physique)
    }

    func testReglages() throws {
        var r = ReglagesPhysique(try physique())
        XCTAssertEqual(r.angle, 12)
        (r.angle, r.long, r.longueur) = (0, 10, 100)
        XCTAssertEqual(r.terrain, Terrain(x: 11.5, y: 2, angle: 0, longueur: 100, largeur: 68))
        r.periodes[0].debut = "15:01:00"
        XCTAssertTrue(r.corps.json.hasPrefix(#"{"periodes":[{"debut":"15:01:00","fin":"15:46:00"},"#))
    }

    func testHeuresSaisies() throws {
        XCTAssertEqual(["15h00", "9:05:07", " 15:00 ", "24:00", "15", "", "15:61"].map(Physique.Heures.lire), ["15:00:00", "09:05:07", "15:00:00", nil, nil, nil, nil])
        var r = ReglagesPhysique(try physique())
        XCTAssertTrue(r.sontValables)
        r.periodes[1].fin = "fin"
        XCTAssertFalse(r.sontValables)
    }

    func testCarteDeChaleur() {
        let plat = Terrain(x: 0, y: 0, angle: 0, longueur: 105, largeur: 68)
        let carte = CarteDeChaleur(positions: (0..<600).map { i in [Double(i % 20), Double(i % 15), 1, 0] }, terrain: plat)
        XCTAssertEqual([carte.largeur, carte.hauteur], [210, 136])
        XCTAssertEqual(carte.pixels.count, 210 * 136 * 4)
        func opacite(_ x: Int, _ y: Int) -> UInt8 { carte.pixels[(y * carte.largeur + x) * 4 + 3] }
        // présent à droite du centre, vers le haut ; jamais dans le coin en bas à gauche
        XCTAssertGreaterThan(opacite(124, 54), 200)
        XCTAssertEqual(opacite(4, 130), 0)
    }

    func testCarteVide() {
        let carte = CarteDeChaleur(positions: [], terrain: terrain)
        XCTAssertTrue(stride(from: 3, to: carte.pixels.count, by: 4).allSatisfy { carte.pixels[$0] == 0 })
    }
}
