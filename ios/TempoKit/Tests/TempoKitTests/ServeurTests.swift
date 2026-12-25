import XCTest
@testable import TempoKit

/// Essai de bout en bout contre le serveur du dépôt, sur sa saison de démonstration.
/// `TEMPO_ESSAI` : adresse d'un serveur lancé pour l'occasion. Sans elle, ces tests sont passés.
final class ServeurTests: XCTestCase {
    private func ouvrir() async throws -> Api {
        guard let adresse = ProcessInfo.processInfo.environment["TEMPO_ESSAI"] else { throw XCTSkip("TEMPO_ESSAI absent") }
        let client = Client(adresse: try AdresseServeur.lire(adresse))
        let jeton = try await client.entrer(.demo)
        let dossier = FileManager.default.temporaryDirectory.appendingPathComponent("tempo-essai-\(UUID().uuidString)")
        addTeardownBlock { try? FileManager.default.removeItem(at: dossier) }
        return Api(client: client.avec(jeton: jeton), cache: Cache(dossier: dossier))
    }

    private func refus(_ action: () async throws -> Void) async -> ErreurTempo? {
        do { try await action() } catch { return error as? ErreurTempo }
        return nil
    }

    func testAcces() async throws {
        let api = try await ouvrir()
        let compte = try await api.client.compte()
        XCTAssertTrue(compte.connecte && compte.demo)
        let anonyme = Api(client: api.client.avec(jeton: "inconnu"))
        let e = await refus { _ = try await anonyme.lire(.matchs) }
        XCTAssertEqual(e, .deconnecte)
    }

    func testToutesLesLectures() async throws {
        let api = try await ouvrir()
        let accueil = try await api.lire(.accueil)
        XCTAssertFalse(accueil.nom.isEmpty)
        let matchs = try await api.lire(.matchs)
        XCTAssertFalse(matchs.termines.isEmpty)
        XCTAssertEqual(matchs.prochain?.id, accueil.match?.id)
        for m in matchs {
            let detail = try await api.lire(.match(m.id))
            XCTAssertEqual(detail.match.id, m.id)
            XCTAssertFalse(detail.resume().isEmpty)
            if let p = try await api.lire(.physique(m.id)).physique {
                XCTAssertGreaterThan(p.total.distance, 1000)
                XCTAssertEqual(CarteDeChaleur(positions: p.positions, terrain: p.terrain).pixels.count % 4, 0)
            }
            _ = try await api.lire(.rapports(m.id))
            _ = try await api.lire(.discussion(.match(m.id)))
        }
        let suivi = try await api.lire(.suivi)
        XCTAssertFalse(suivi.notes.isEmpty)
        let fiches = try await api.lire(.fiches)
        // la fiche d'arbitre calculée sur l'iPhone est celle du serveur, sauf si dix minutes viennent de passer
        let avant = Date()
        let duServeur = try await api.lire(.accueil).fiche
        if FicheArbitre.periode(avant) == FicheArbitre.periode(Date()) { XCTAssertEqual(FicheArbitre.duMoment(dans: fiches, a: avant), duServeur) }
        XCTAssertFalse(fiches.contains { $0.rubrique == .autre })
        for f in fiches { XCTAssertFalse(TexteFiche.decouper(f.texte).isEmpty) }
        let quiz = try await api.lire(.quiz)
        XCTAssertFalse(Quiz.composer(quiz).isEmpty)
        let branches = try await api.lire(.branches)
        XCTAssertEqual(branches.possibles, [])
        _ = try await api.lire(.progres)
        _ = try await api.lire(.enseignements)
        _ = try await api.lire(.montre)
        _ = try await api.lire(.discussion(.saison))
    }

    func testVieDUnMatch() async throws {
        let api = try await ouvrir()
        var fiche = FicheMatch()
        (fiche.equipeDom, fiche.equipeExt, fiche.nomDom, fiche.indemnite) = ("ESSAI", "TEST", "Essai FC", "38,50")
        let m = try await api.creer(fiche)
        XCTAssertEqual(m.indemnite, 38.5)
        var modifiee = FicheMatch(m)
        XCTAssertEqual(modifiee.indemnite, "38,50")
        (modifiee.scoreDom, modifiee.scoreExt, modifiee.indemnite) = ("2", "1", "")
        let relu = try await api.modifier(m.id, modifiee)
        XCTAssertEqual([relu.scoreDom, relu.scoreExt], [2, 1])
        XCTAssertNil(relu.indemnite)
        try await api.noterBilan(m.id, Bilan(texte: "Bien placé", ressenti: 4))
        try await api.noter(critere: "lois", niveau: .acquis, raison: "Rien à signaler", match: m.id)
        var detail = try await api.lire(.match(m.id))
        XCTAssertEqual(detail.match.bilan, "Bien placé")
        XCTAssertEqual(detail.notes, [Note(critere: "lois", niveau: .acquis, raison: "Rien à signaler")])
        try await api.noter(critere: "lois", niveau: nil, raison: "", match: m.id)
        detail = try await api.lire(.match(m.id))
        XCTAssertEqual(detail.notes, [])
        let etapes = try await api.cocher("Sifflet", fait: true, match: m.id)
        XCTAssertEqual(etapes.etapes, ["Sifflet"])
        XCTAssertTrue(etapes.envoye)
        try await api.supprimer(m.id)
        let e = await refus { _ = try await api.lire(.match(m.id)) }
        XCTAssertEqual(e, .refus("match introuvable", statut: 404))
        let sansNom = await refus { _ = try await api.creer(FicheMatch()) }
        XCTAssertEqual(sansNom, .refus("équipe domicile : abréviation de 1 à 6 caractères, équipe extérieur : abréviation de 1 à 6 caractères", statut: 400))
    }

    func testCorrectionDeLaTimeline() async throws {
        let api = try await ouvrir()
        let matchs = try await api.lire(.matchs)
        let id = try XCTUnwrap(matchs.termines.first(where: \.termine)).id
        let avant = try await api.lire(.match(id))
        var e = SaisieEvenement()
        (e.type, e.equipe, e.minute, e.ajoutees, e.numero, e.motif) = (.carton, 1, "45", "1", "6", "A6")
        var apres = try await api.ajouter(e, match: id)
        let ligne = try XCTUnwrap(apres.compteRendu?.timeline.first { $0.min == "45+1'" && $0.num == 6 })
        XCTAssertEqual(ligne.motif, "A6")
        var corrige = SaisieEvenement(ligne)
        corrige.numero = "7"
        apres = try await api.corriger(try XCTUnwrap(ligne.id), corrige, match: id)
        XCTAssertTrue(try XCTUnwrap(apres.compteRendu).timeline.contains { $0.id == ligne.id && $0.num == 7 })
        apres = try await api.supprimer(evenement: try XCTUnwrap(ligne.id), match: id)
        XCTAssertEqual(apres.compteRendu?.timeline.count, avant.compteRendu?.timeline.count)
        e.minute = "119"
        e.ajoutees = ""
        let hors = await refus { _ = try await api.ajouter(e, match: id) }
        XCTAssertTrue(hors?.errorDescription?.contains("hors du match") == true)
        apres = try await api.retablirTimeline(id)
        XCTAssertEqual(apres.compteRendu?.corrige, false)
        XCTAssertEqual(apres.compteRendu?.timeline, avant.compteRendu?.timeline)
    }

    func testFichierGarminEtReglages() async throws {
        let api = try await ouvrir()
        let matchs = try await api.lire(.matchs)
        let id = try XCTUnwrap(matchs.last(where: { !$0.aVenir })).id
        // dix minutes d'allers-retours, un point toutes les deux secondes
        let points = (0..<300).map { i -> String in
            let (m, s) = (i * 2 / 60, i * 2 % 60)
            let lat = 44.9 + 0.0003 * sin(Double(i) / 9), lon = -0.5 + 0.0006 * sin(Double(i) / 14)
            return "<trkpt lat=\"\(lat)\" lon=\"\(lon)\"><time>2026-12-05T14:\(String(format: "%02d:%02d", m, s))Z</time></trkpt>"
        }
        let gpx = "<gpx><trk><trkseg>\(points.joined())</trkseg></trk></gpx>"
        let recu = try await api.envoyerTrace(Data(gpx.utf8), nom: "essai été.gpx", match: id)
        let p = try XCTUnwrap(recu.physique)
        XCTAssertEqual(p.fichier, "essai été.gpx")
        var r = ReglagesPhysique(p)
        r.angle = 90
        r.periodes = [Physique.Heures(debut: "15h01", fin: "15:08:00")]
        let regle = try await api.regler(r, match: id)
        XCTAssertEqual(regle.physique?.terrain.angle, 90)
        XCTAssertEqual(regle.physique?.periodes, [Physique.Heures(debut: "15:01:00", fin: "15:08:00")])
        let recalcule = try await api.recalculer(id)
        XCTAssertEqual(recalcule.physique?.terrain, p.terrain)
        let vide = await refus { _ = try await api.envoyerTrace(Data("rien".utf8), nom: "vide.tcx", match: id) }
        XCTAssertTrue(vide?.errorDescription?.hasPrefix("aucun point GPS") == true)
    }

    func testConseilsEcheancesEtQuiz() async throws {
        let api = try await ouvrir()
        try await api.ajouterConseil(theme: "parole", type: .exercice, texte: "Essai : parler plus bas")
        var suivi = try await api.lire(.suivi)
        let c = try XCTUnwrap(suivi.conseils.first { $0.texte == "Essai : parler plus bas" })
        try await api.modifierConseil(c.id, texte: "Essai modifié")
        try await api.modifierConseil(c.id, fait: true)
        suivi = try await api.lire(.suivi)
        XCTAssertEqual(suivi.conseils.first { $0.id == c.id }.map { "\($0.texte) \($0.fait)" }, "Essai modifié true")
        try await api.supprimerConseil(c.id)

        let demain = Date().addingTimeInterval(86_400)
        try await api.ajouterEcheance(date: demain, titre: "Essai")
        var accueil = try await api.lire(.accueil)
        let e = try XCTUnwrap(accueil.echeances.first { $0.titre == "Essai" })
        XCTAssertEqual(e.quand?.joursAvant(), 1)
        try await api.modifierEcheance(e.id, date: demain, titre: "Essai deux")
        try await api.supprimerEcheance(e.id)
        accueil = try await api.lire(.accueil)
        XCTAssertFalse(accueil.echeances.contains { $0.titre.hasPrefix("Essai") })

        let questions = try await api.lire(.quiz)
        let q = try XCTUnwrap(questions.first)
        let envoye = try await api.repondre(q.id, juste: false)
        XCTAssertTrue(envoye)
        let relues = try await api.lire(.quiz)
        XCTAssertEqual(relues.first { $0.id == q.id }?.juste, false)

        let faute = try XCTUnwrap(questions.first(where: \.estFauteAJuger))
        let choix = try XCTUnwrap(faute.choix.last)
        let envoyee = try await api.repondre(faute.id, juste: false, choisi: choix)
        XCTAssertTrue(envoyee)
        let jugees = try await api.lire(.quiz)
        XCTAssertEqual(jugees.first { $0.id == faute.id }?.choisi, choix)

        let fiches = try await api.lire(.fiches)
        let f = try XCTUnwrap(fiches.first)
        try await api.corriger(fiche: f.id, "Texte corrigé")
        let corrigees = try await api.lire(.fiches)
        XCTAssertEqual(corrigees.first { $0.id == f.id }?.texte, "Texte corrigé")
    }
}
