import XCTest
@testable import TempoKit

/// Saisies de travers, réponses inattendues et limites : l'appli ne plante pas et n'invente rien.
final class RobustesseTests: XCTestCase {
    // MARK: Dates

    func testDatesIllisibles() {
        for texte in ["", "T", "2026", "2026-13-01", "2026-00-10", "2026-12-32", "20/12/2026", "a-b-c", "2026-12-20-1T10:00"] {
            XCTAssertNil(DateMatch(texte), texte)
        }
    }

    func testJoursDeLaSemaineEtAnneesBissextiles() throws {
        XCTAssertEqual(try XCTUnwrap(DateMatch("2028-02-29T10:30")).court, "mar. 29 févr.")
        XCTAssertEqual(try XCTUnwrap(DateMatch("2027-01-01")).longue, "Vendredi 1 janvier")
        XCTAssertEqual(try XCTUnwrap(DateMatch("2000-02-29")).court, "mar. 29 févr.")
        XCTAssertEqual(try XCTUnwrap(DateMatch("1969-12-31")).court, "mer. 31 déc.")
    }

    func testEcheances() throws {
        func echeance(_ date: String) throws -> String? { try XCTUnwrap(DateMatch(date)).echeance(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier) }
        XCTAssertNil(try echeance("2026-12-19T23:59"))
        XCTAssertEqual(try echeance("2026-12-20T00:00"), "aujourd'hui")
        XCTAssertEqual(try echeance("2026-12-21T00:00"), "demain")
        XCTAssertEqual(try echeance("2027-01-03T00:00"), "dans 14 jours")
        // le passage à l'heure d'été ne décale pas le compte
        XCTAssertEqual(try XCTUnwrap(DateMatch("2027-03-29")).joursAvant(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier), 99)
    }

    func testAllerRetourDuSelecteur() throws {
        for texte in ["2026-12-20T15:00", "2027-03-28T10:05", "2028-02-29T00:00"] {
            let date = try XCTUnwrap(DateMatch(texte)?.date(calendrier: Exemples.calendrier))
            XCTAssertEqual(DateMatch.texte(de: date, calendrier: Exemples.calendrier), texte)
        }
    }

    func testHorodatages() {
        XCTAssertNil(Horodatage.lire(nil))
        XCTAssertNil(Horodatage.lire("hier"))
        XCTAssertEqual(Horodatage.lire("2026-12-20T10:00:00Z"), Horodatage.lire("2026-12-20T10:00:00.000Z"))
        XCTAssertEqual(Horodatage.court(iso: "n'importe quoi"), "jamais")
        let debut = Date(timeIntervalSince1970: 1000)
        XCTAssertEqual(Horodatage.depuis(debut, maintenant: debut.addingTimeInterval(-30)), "0 s")
        XCTAssertEqual(Horodatage.depuis(debut, maintenant: debut.addingTimeInterval(59.4)), "59 s")
        XCTAssertEqual(Horodatage.depuis(debut, maintenant: debut.addingTimeInterval(59.6)), "1 min 00")
    }

    // MARK: Matchs

    func testAbreviation() {
        XCTAssertEqual(FicheMatch.abreger("bruges"), "BRUGES")
        XCTAssertEqual(FicheMatch.abreger("saint-médard"), "SAINT-")
        XCTAssertEqual(FicheMatch.abreger("straße"), "STRASS")
        XCTAssertEqual(FicheMatch.abreger(""), "")
    }

    func testFicheIncomplete() {
        var f = FicheMatch(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier)
        XCTAssertEqual(f.date, "2026-12-21T15:00")
        XCTAssertFalse(f.estComplete)
        (f.equipeDom, f.equipeExt) = ("LYS", "  ")
        XCTAssertFalse(f.estComplete)
        f.equipeExt = "PIN"
        XCTAssertTrue(f.estComplete)
        // rien de saisi : le serveur doit effacer, pas recevoir un texte vide
        XCTAssertTrue(f.corps.json.contains(#""indemnite":null"#))
        XCTAssertTrue(f.corps.json.contains(#""score_dom":null,"score_ext":null"#))
    }

    func testLIndemniteSeRelitCommeElleSeSaisit() throws {
        for (json, saisie) in [("42.5", "42,50"), ("38", "38"), ("0", "0")] {
            let m: Match = try Exemples.lire("{\(Exemples.champs().replacingOccurrences(of: "\"indemnite\":null", with: "\"indemnite\":\(json)"))}")
            XCTAssertEqual(FicheMatch(m).indemnite, saisie)
        }
    }

    func testListesPasEncoreConnuesDeLAppli() throws {
        // une catégorie ou une couleur ajoutée côté serveur ne fait pas planter une appli plus ancienne
        let champs = Exemples.champs().replacingOccurrences(of: "\"categorie\":1", with: "\"categorie\":40").replacingOccurrences(of: "\"competition\":0", with: "\"competition\":-1")
        let m: Match = try Exemples.lire("{\(champs)}")
        let resume = DetailMatch(match: m, debriefs: [], notes: []).resume(maintenant: Exemples.maintenant, calendrier: Exemples.calendrier)
        XCTAssertFalse(resume.contains { $0.nom == "Catégorie" || $0.nom == "Compétition" })
        XCTAssertNil([1, 2][sur: -1])
        XCTAssertNil([1, 2][sur: 2])
    }

    // MARK: Timeline

    func testLigneDUnTypeInconnu() throws {
        let l: LigneTimeline = try Exemples.lire(#"{"id":4,"min":"12'","type":"var","texte":"Vérification"}"#)
        XCTAssertEqual(l.type, .autre)
        XCTAssertFalse(l.seCorrige)
        XCTAssertEqual(l.description(equipes: ["LYS", "PIN"]), "Vérification")
    }

    func testLectureAVoixHaute() {
        let equipes = ["LYS", "PIN"]
        XCTAssertEqual(LigneTimeline(id: 1, min: "45+2'", type: .but, score: "2-1", eq: 1, num: 9).description(equipes: equipes), "Minute 45+2, but, numéro 9 de PIN, score 2 à 1")
        XCTAssertEqual(LigneTimeline(id: 1, min: "3'", type: .but).description(equipes: equipes), "Minute 3, but")
        XCTAssertEqual(LigneTimeline(id: 1, min: "60'", type: .remplacement, eq: 0, num: 8, entrant: 14).description(equipes: equipes), "Minute 60, changement, LYS, sort 8, entre 14")
        XCTAssertEqual(LigneTimeline(id: 1, min: "60'", type: .carton, eq: 7, num: 5, couleur: .rouge).description(equipes: equipes), "Minute 60, carton rouge, numéro 5")
    }

    func testCorrectionDUneMinuteEnTempsAdditionnel() {
        let s = SaisieEvenement(LigneTimeline(id: 3, min: "90+4'", type: .carton, eq: 0, num: 6, couleur: .jaune, motif: "A1"))
        XCTAssertEqual([s.minute, s.ajoutees, s.numero], ["90", "4", "6"])
        XCTAssertNil(s.manque)
        XCTAssertTrue(s.corps.json.contains(#""min":"90+4""#))
    }

    func testCartonBlancSansMotifEtNumeroVide() {
        var s = SaisieEvenement()
        XCTAssertEqual(s.manque, "Choisissez l'équipe")
        s.equipe = 1
        XCTAssertEqual(s.manque, "Minute à remplir")
        s.minute = "douze"
        XCTAssertEqual(s.manque, "Minute à remplir")
        (s.type, s.minute, s.carton, s.motif) = (.carton, "12", .blanc, "A1")
        XCTAssertNil(s.manque)
        XCTAssertEqual(s.corps.json, #"{"c":"B","eq":1,"min":"12","motif":null,"num":null,"type":"carton"}"#)
    }

    func testEcartSeulementSiLeScoreEstComplet() throws {
        let m = try Exemples.match()
        XCTAssertNil(Timeline.ecart(lignes: [], match: m, score: nil))
        XCTAssertNil(Timeline.ecart(lignes: [], match: m, score: [1]))
        XCTAssertNil(Timeline.ecart(lignes: [], match: m, score: [0, 0]))
        // un but contre une équipe inconnue ne compte pour personne
        XCTAssertNotNil(Timeline.ecart(lignes: [LigneTimeline(min: "1'", type: .but)], match: m, score: [1, 0]))
    }

    // MARK: Fiches

    func testMarkdownInacheve() {
        for texte in ["**", "****", "**gras", "«", "« sans fin", "[lien", "[lien](https:", "[](https://a.fr)", "[a](http://a.fr)", "|", "||", "| a", "-", "1.", "- "] {
            let blocs = TexteFiche.decouper(texte)
            XCTAssertLessThanOrEqual(blocs.count, 1, texte)
            // rien ne disparaît et rien ne devient un lien
            let morceaux = TexteFiche.morceaux(texte)
            XCTAssertEqual(morceaux.map(\.texte).joined(), TexteFiche.insecable(texte), texte)
            XCTAssertFalse(morceaux.contains { if case .lien = $0.style { return true } else { return false } }, texte)
        }
        XCTAssertEqual(TexteFiche.decouper("\n\n  \n"), [])
    }

    func testRechercheVideOuPonctuation() {
        let f = [Fiche(id: 1, rubrique: .loi, titre: "Main", texte: "Bras écarté")]
        for demande in ["", "   ", "?!", "«»"] { XCTAssertTrue(Recherche.chercher(demande, dans: f).isEmpty) }
        XCTAssertEqual(Recherche.chercher("MAIN", dans: f).count, 1)
        XCTAssertEqual(Recherche.reperer("bras", dans: "Bras  écarté").map(\.texte).joined(), "Bras  écarté")
    }

    func testDerouleSansCoupEnvoi() {
        XCTAssertEqual(Etape("H − 45 : Consignes", coupEnvoi: nil).quand, "H − 45")
        XCTAssertEqual(Etape("H - 1 h 15 : Arrivée", coupEnvoi: "00:30").quand, "23:15")
        XCTAssertEqual(Etape("Mi-temps : Boire", coupEnvoi: "15:00").quand, "Mi-temps")
        XCTAssertEqual(Etape("Sans repère", coupEnvoi: "15:00").quoi, "Sans repère")
        XCTAssertEqual(Etape(" : ", coupEnvoi: "15:00").quoi, " : ")
        XCTAssertEqual(Etape("H − 45 : Consignes", coupEnvoi: "bientôt").quand, "H − 45")
    }

    func testProgrammesImpossibles() {
        for texte in ["", "| Exercices |", "| Partie | Exercices |\n| --- | --- |", "| Partie | Exercices |\n| --- | --- |\n| Fin | |", "| Partie | Exercices |\n| --- | --- |\n| Fin | · · |"] {
            XCTAssertNil(Programme(texte), texte)
        }
        // un nombre de passages déraisonnable se lit comme du texte
        let p = Programme("| Partie | Exercices |\n| --- | --- |\n| Course | 999 fois : Courir (15 s) |")
        XCTAssertEqual(p?.parties.first?.exercices.first?.phases.count, 1)
        // ligne plus courte que le tableau
        XCTAssertNil(Programme("| Partie | Durée | Exercices |\n| --- | --- | --- |\n| Seule |"))
    }

    // MARK: Quiz

    func testSerieVide() {
        var s = Serie(Quiz.composer([]))
        XCTAssertTrue(s.estFinie)
        XCTAssertNil(s.courante)
        s.noter(true)
        s.suivante()
        XCTAssertEqual(s.score, "0 juste sur 0")
        XCTAssertNil(BilanFautes([]).phrase)
    }

    // MARK: Physique

    func testHeuresDeJeu() {
        for (saisie, lue) in [("15h", nil), ("15:00", "15:00:00"), ("9h5", "09:05:00"), (" 15:00:07 ", "15:00:07"), ("24:00", nil), ("12:60", nil), ("-1:00", nil), ("1:2:3:4", nil), ("", nil)] as [(String, String?)] {
            XCTAssertEqual(Physique.Heures.lire(saisie), lue, saisie)
        }
    }

    func testCarteAvecDesPositionsAbimees() {
        let terrain = Terrain(x: 0, y: 0, angle: 30, longueur: 60, largeur: 40)
        let carte = CarteDeChaleur(positions: [[], [1], [0, 0], [5000, 5000, 3], [0, 0, 10, 0]], terrain: terrain, pixelsParMetre: 1)
        XCTAssertEqual(carte.pixels.count, 60 * 40 * 4)
        // seule la bonne position chauffe, au milieu
        XCTAssertGreaterThan(carte.pixels[(20 * 60 + 30) * 4 + 3], 200)
        XCTAssertEqual(carte.pixels[3], 0)
    }

    // MARK: Accueil

    func testFicheDuMomentSansConseil() throws {
        XCTAssertNil(FicheArbitre.duMoment(dans: [], a: Date()))
        XCTAssertNil(FicheArbitre.duMoment(dans: [Fiche(id: 1, rubrique: .loi, titre: "a", texte: "b")], a: Date()))
        let conseils = (1...3).map { Fiche(id: $0, rubrique: .conseil, titre: "\($0)", texte: "") }
        // même suite que sur le site, et retour à la première après la dernière
        let suite = (0..<4).compactMap { FicheArbitre.duMoment(dans: conseils, a: Date(timeIntervalSince1970: Double($0) * 600))?.numero }
        XCTAssertEqual(suite, [1, 2, 3, 1])
        let derniere = try XCTUnwrap(FicheArbitre.duMoment(dans: conseils, a: Date(timeIntervalSince1970: 1200)))
        XCTAssertEqual(derniere.suivante(dans: conseils)?.numero, 1)
        // fiche supprimée entre-temps
        XCTAssertEqual(derniere.suivante(dans: Array(conseils.prefix(2)))?.numero, 1)
        XCTAssertNil(derniere.suivante(dans: []))
    }
}
