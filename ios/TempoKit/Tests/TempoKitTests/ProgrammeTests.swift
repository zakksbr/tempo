import XCTest
@testable import TempoKit

final class ProgrammeTests: XCTestCase {
    /// Programme inventé.
    private let texte = """
        **Matériel :** deux plots.

        | Bloc | Durée | Exercices | Repère |
        | --- | --- | --- | --- |
        | 1. Mise en route | 3 min | Trottiner (2 min) · Marcher (1 min) | Souffler |
        | 2. Mobilité | 4 min | 3 fois chacun : cercles de bras · balancements (avant, puis côté) | Sur place |
        | 3. **Étirements** | 1 min | Voir le tableau ci-dessous | |
        | 4. Fin | 1 min | Boire | |

        | Muscle | Tenir (4 s) | Relâcher (6 s) |
        | --- | --- | --- |
        | Dos | Se pencher | Se redresser |
        | Épaules | Tirer le coude | Secouer les bras |
        """
    private let zero = Date(timeIntervalSince1970: 1_797_760_800)

    private func programme() throws -> Programme { try XCTUnwrap(Programme(texte)) }
    private func a(_ s: Double) -> Date { zero.addingTimeInterval(s) }

    func testLectureDeLaFiche() throws {
        let p = try programme()
        XCTAssertEqual(p.parties.map(\.nom), ["Mise en route", "Mobilité", "Étirements", "Fin"])
        XCTAssertEqual(p.minutes, 9)
        XCTAssertEqual(p.parties[0].exercices.map(\.nom), ["Trottiner", "Marcher"])
        XCTAssertEqual(p.parties[0].exercices.map { $0.phases.map(\.duree) }, [[120], [60]])
        XCTAssertEqual(p.parties[1].exercices.map(\.nom), ["Cercles de bras", "Balancements"])
        XCTAssertEqual(p.parties[1].exercices.map(\.consigne), ["3 fois", "3 fois. Avant, puis côté"])
        XCTAssertTrue(p.parties[1].exercices.allSatisfy { $0.phases.isEmpty })
        XCTAssertEqual(p.parties[1].repere, "Sur place")
    }

    func testEtirementsRepetesPourTenirLaDuree() throws {
        // 2 muscles de 10 s dans 1 minute : trois passages
        let e = try programme().parties[2].exercices
        XCTAssertEqual(e.map(\.nom), ["Dos", "Épaules"])
        XCTAssertEqual(e[0].phases.map(\.nom), ["En place", "Tenir", "Relâcher", "Tenir", "Relâcher", "Tenir", "Relâcher"])
        XCTAssertEqual(e[0].phases.map(\.duree), [5, 4, 6, 4, 6, 4, 6])
        XCTAssertEqual(e[1].phases[3].geste, "Tirer le coude")
        XCTAssertEqual([e[1].phases[3].passage, e[1].phases[3].passages], [2, 3])
    }

    func testCoursesRepetees() throws {
        let p = try XCTUnwrap(Programme("""
            | Bloc | Durée | Exercices |
            | --- | --- | --- |
            | 1. Sprints | 2 min | 3 fois : Courir 68 m (15 s) · récupérer (20 s) |
            | 2. Transitions | 2 min | 2 fois : sprint, demi-tour · marcher (20 s) |
            """))
        let courses = p.parties[0].exercices
        XCTAssertEqual(courses.map(\.nom), ["Sprints"])
        XCTAssertEqual(courses[0].phases.map(\.duree), [10, 15, 20, 15, 20, 15, 20])
        XCTAssertEqual(courses[0].phases.last, .init(nom: "Récupérer", geste: "", duree: 20, passage: 3, passages: 3))
        // un temps manque : l'arbitre passe à la suite lui-même
        XCTAssertEqual(p.parties[1].exercices.map(\.consigne), ["2 fois", "2 fois"])

        var s = Seance(p, debut: zero)
        s.avancer(a: a(10))
        XCTAssertEqual(s.phase?.nom, "Courir 68 m")
        s.avancer(a: a(10 + 35 + 15))
        XCTAssertEqual([s.phase?.nom, s.phase.map { "\($0.passage)" }], ["Récupérer", "2"])
        XCTAssertEqual(s.avancement, 4.0 / 7, accuracy: 0.001)
        s.avancer(a: a(10 + 35 * 3))
        XCTAssertEqual(s.partie.nom, "Transitions")
    }

    func testCircuitEnTours() throws {
        let p = try XCTUnwrap(Programme("| Bloc | Exercices |\n| --- | --- |\n| Force | 2 tours, 30 s entre les exercices : 15 squats · gainage (45 s) |"))
        XCTAssertEqual(p.parties[0].exercices.map(\.nom), ["15 squats", "Gainage", "15 squats", "Gainage"])
        XCTAssertEqual(p.parties[0].exercices.map(\.consigne), ["Tour 1 sur 2. 30 s entre les exercices", "Tour 1 sur 2", "Tour 2 sur 2. 30 s entre les exercices", "Tour 2 sur 2"])
    }

    func testFichesQuiNeSeSuiventPas() {
        XCTAssertNil(Programme("Courir cinq minutes."))
        XCTAssertNil(Programme("| Cas | Reprise |\n| --- | --- |\n| Main | Coup franc |"))
        XCTAssertNil(Programme("| Bloc | Exercices |\n| --- | --- |\n| Un | |"))
        // renvoi vers un tableau absent : la consigne reste lisible
        XCTAssertEqual(Programme("| Bloc | Exercices |\n| --- | --- |\n| Un | Voir le tableau |")?.parties[0].exercices[0].nom, "Voir le tableau")
    }

    func testNomsTropLongs() throws {
        let p = try XCTUnwrap(Programme("""
            | Bloc | Exercices |
            | --- | --- |
            | Réveil musculaire complet | Trottiner, autour du terrain, en changeant de rythme (2 min) · Sauter, puis courir |
            """))
        XCTAssertEqual(p.parties[0].nomCourt, "Réveil")
        XCTAssertEqual(p.parties[0].exercices.map(\.nom), ["Trottiner", "Sauter, puis courir"])
        XCTAssertEqual(p.parties[0].exercices.map(\.consigne), ["Autour du terrain, en changeant de rythme", ""])
        XCTAssertEqual(p.parties[0].exercices[0].phases.map(\.duree), [120])
    }

    func testDurees() {
        XCTAssertEqual(["3 min", "45 s", "1 min 30", "1 min 05 s", "2\u{00a0}min"].map(Programme.secondes), [180, 45, 90, 65, 120])
        XCTAssertEqual(["60, 80, puis 90 %", "min", "0 s", "3 fois", "1 min 90", ""].map(Programme.secondes), [nil, nil, nil, nil, nil, nil])
    }

    func testLesTempsComptesSEnchainent() throws {
        var s = Seance(try programme(), debut: zero)
        XCTAssertEqual(s.decompte(a: zero)?.texte, "2:00")
        s.avancer(a: a(119.9))
        XCTAssertEqual(s.exercice.nom, "Trottiner")
        XCTAssertEqual(s.decompte(a: a(119.9))?.texte, "0:01")
        s.avancer(a: a(120))
        XCTAssertEqual(s.exercice.nom, "Marcher")
        XCTAssertEqual(s.decompte(a: a(120))?.texte, "1:00")
    }

    func testRetourApresUneLongueVeille() throws {
        var s = Seance(try programme(), debut: zero)
        s.avancer(a: a(200))
        // s'arrête au premier exercice sans durée, dont la partie a commencé à 3 min
        XCTAssertEqual(s.exercice.nom, "Cercles de bras")
        XCTAssertEqual(s.decompte(a: a(200)), .init(secondes: 220, exercice: false))
        s.avancer(a: a(9000))
        XCTAssertEqual(s.exercice.nom, "Cercles de bras")
        XCTAssertNil(s.finieLe)
    }

    func testPartieDepassee() throws {
        var s = Seance(try programme(), debut: zero)
        s.avancer(a: a(180))
        s.suivant(a: a(300))
        XCTAssertEqual(s.exercice.nom, "Balancements")
        XCTAssertEqual(s.decompte(a: a(420))?.texte, "0:00")
        XCTAssertEqual(s.decompte(a: a(432))?.texte, "+0:12")
    }

    func testPhasesDUnEtirement() throws {
        var s = Seance(try programme(), debut: zero)
        for t in [1.0, 2, 3, 4] { s.suivant(a: a(t)) }
        XCTAssertEqual([s.exercice.nom, s.phase?.nom], ["Dos", "En place"])
        s.avancer(a: a(9))
        XCTAssertEqual([s.phase?.nom, s.phase?.geste], ["Tenir", "Se pencher"])
        s.avancer(a: a(4 + 5 + 30))
        XCTAssertEqual([s.exercice.nom, s.phase?.nom], ["Épaules", "En place"])
        // Suivant passe tout le muscle, pas un seul temps
        s.suivant(a: a(40))
        XCTAssertEqual(s.partie.nom, "Fin")
    }

    func testPause() throws {
        var s = Seance(try programme(), debut: zero)
        s.mettreEnPause(a: a(30))
        s.avancer(a: a(600))
        XCTAssertEqual(s.exercice.nom, "Trottiner")
        XCTAssertEqual(s.decompte(a: a(600))?.texte, "1:30")
        s.reprendre(a: a(600))
        XCTAssertEqual(s.decompte(a: a(610))?.texte, "1:20")
        XCTAssertEqual(s.ecoule(a: a(610)), 40)
        // Suivant pendant une pause la termine
        s.mettreEnPause(a: a(620))
        s.suivant(a: a(700))
        XCTAssertFalse(s.enPause)
        XCTAssertEqual(s.decompte(a: a(700))?.texte, "1:00")
    }

    func testPrecedent() throws {
        var s = Seance(try programme(), debut: zero)
        s.precedent(a: a(5))
        XCTAssertTrue(s.auDebut)
        s.avancer(a: a(180))
        s.precedent(a: a(190))
        XCTAssertEqual(s.exercice.nom, "Marcher")
        XCTAssertEqual(s.decompte(a: a(190))?.texte, "1:00")
        // la partie suivante repart de son nouveau début
        s.suivant(a: a(200))
        XCTAssertEqual(s.decompte(a: a(200))?.texte, "4:00")
        // revenir dans une partie ne rend pas le temps passé
        s.suivant(a: a(210))
        s.suivant(a: a(220))
        s.precedent(a: a(230))
        XCTAssertEqual(s.exercice.nom, "Balancements")
        XCTAssertEqual(s.decompte(a: a(230))?.texte, "3:30")
    }

    func testFin() throws {
        var s = Seance(try programme(), debut: zero)
        for t in 1...6 { s.suivant(a: a(Double(t))) }
        XCTAssertTrue(s.auDernier)
        XCTAssertNil(s.suivantDeLaListe)
        s.suivant(a: a(65))
        XCTAssertEqual(s.finieLe, a(65))
        s.suivant(a: a(70))
        s.precedent(a: a(71))
        s.mettreEnPause(a: a(72))
        XCTAssertEqual(s.ecoule(a: a(900)), 65)
        XCTAssertFalse(s.enPause)
    }
}
