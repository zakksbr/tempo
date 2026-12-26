import XCTest
@testable import TempoKit

final class ApiTests: XCTestCase {
    private var dossier: URL!
    private let serveur = FauxServeur()

    override func setUp() { dossier = FileManager.default.temporaryDirectory.appendingPathComponent("tempo-\(UUID().uuidString)") }
    override func tearDown() { try? FileManager.default.removeItem(at: dossier) }

    private func api(jeton: String? = "jeton") -> Api {
        Api(client: Client(adresse: URL(string: "https://tempo.example")!, jeton: jeton, transport: serveur), cache: Cache(dossier: dossier))
    }

    func testAdresseDuServeur() throws {
        XCTAssertEqual(try AdresseServeur.lire(" tempo.example/ ").absoluteString, "https://tempo.example")
        XCTAssertEqual(try AdresseServeur.lire("https://tempo.example:8443").absoluteString, "https://tempo.example:8443")
        XCTAssertEqual(try AdresseServeur.lire("http://localhost:3000").absoluteString, "http://localhost:3000")
        XCTAssertEqual(try AdresseServeur.lire("https://tempo.example/#/match/12").absoluteString, "https://tempo.example")
        for refusee in ["", "http://tempo.example", "ftp://tempo.example", "https://", "https://a b", "https://moi:secret@tempo.example"] {
            XCTAssertThrowsError(try AdresseServeur.lire(refusee), refusee)
        }
    }

    func testConnexion() async throws {
        let client = api(jeton: nil).client
        serveur.prevoir("GET /api/compte", #"{"installe":true,"connecte":false,"demo":false,"nom":null}"#)
        let compte = try await client.compte()
        XCTAssertTrue(compte.installe)
        for (statut, corps) in [(404, "Cannot GET"), (200, "<html>")] {
            serveur.prevoir("GET /api/compte", statut: statut, corps)
            do { _ = try await client.compte(); XCTFail("adresse acceptée") } catch { XCTAssertTrue(error.phrase.hasPrefix("cette adresse")) }
        }
        serveur.prevoir("POST /api/connexion", #"{"jeton":"abc"}"#)
        let jeton = try await client.entrer(.motDePasse("dix caractères"))
        XCTAssertEqual(jeton, "abc")
        XCTAssertNil(serveur.recues.last?.jeton)
        XCTAssertEqual(serveur.recues.last?.corps, #"{"motDePasse":"dix caractères"}"#)
        _ = try await client.entrer(.demo)
        XCTAssertEqual(serveur.recues.last?.corps, #"{"demo":true}"#)
        serveur.prevoir("DELETE /api/connexion", statut: 204, "")
        try await client.avec(jeton: jeton).sortir()
        XCTAssertEqual(serveur.recues.last?.jeton, "Bearer abc")
    }

    func testCreationDeLAcces() {
        XCTAssertFalse(Entree.creation(nom: " ", motDePasse: "0123456789").estComplete)
        XCTAssertFalse(Entree.creation(nom: "Alex", motDePasse: "court").estComplete)
        XCTAssertTrue(Entree.creation(nom: "Alex", motDePasse: "0123456789").estComplete)
        XCTAssertFalse(Entree.motDePasse("").estComplete)
    }

    func testAccueil() async throws {
        serveur.prevoir("GET /api/accueil", """
        {"nom":"Alex","match":{\(Exemples.champs())},"fiche":{"id":8,"titre":"Regarder loin","texte":"t","numero":2,"total":3},
         "echeances":[{"id":1,"date":"2026-12-26","titre":"Examen"},{"id":2,"date":"2027-01-10","titre":"Stage"}]}
        """)
        let a = try await api().lire(.accueil)
        XCTAssertEqual(a.bonjour, "Bonjour Alex\u{a0}!")
        func suite(_ jours: Double) -> [String] { a.aVenir(maintenant: Exemples.maintenant + jours * 86_400, calendrier: Exemples.calendrier).map(\.id) }
        XCTAssertEqual(suite(0), ["match", "echeance-1", "echeance-2"])
        XCTAssertEqual(suite(3), ["echeance-1", "echeance-2"])
        XCTAssertEqual(a.echeances[0].quand?.court, "sam. 26 déc.")
        let conseils = (7...9).map { Fiche(id: $0, rubrique: .conseil, titre: "C\($0)", texte: "t") } + [Fiche(id: 1, rubrique: .loi, titre: "L", texte: "t")]
        XCTAssertEqual(a.fiche?.suivante(dans: conseils)?.numero, 3)
        XCTAssertEqual(a.fiche?.suivante(dans: conseils)?.suivante(dans: conseils)?.titre, "C7")
        XCTAssertNil(a.fiche?.suivante(dans: []))
    }

    func testUneAutreFicheToutesLesDixMinutes() {
        let conseils = (7...9).map { Fiche(id: $0, rubrique: .conseil, titre: "C\($0)", texte: "t") }
        let zero = Date(timeIntervalSince1970: 600 * 3_000_000)
        func numero(_ s: Double) -> Int? { FicheArbitre.duMoment(dans: conseils, a: zero + s)?.numero }
        XCTAssertEqual([0, 599, 600, 1200, 1800].map(numero), [1, 1, 2, 3, 1])
        XCTAssertEqual(FicheArbitre.prochainChangement(apres: zero + 10), zero + 600)
        XCTAssertEqual(FicheArbitre.prochainChangement(apres: zero), zero + 600)
        XCTAssertNil(FicheArbitre.duMoment(dans: [], a: zero))
    }

    func testLeJetonAccompagneChaqueDemande() async throws {
        serveur.prevoir("GET /api/fiches", "[]")
        _ = try await api().lire(.fiches)
        XCTAssertEqual(serveur.recues.first?.jeton, "Bearer jeton")
        XCTAssertEqual(serveur.recues.first?.url, "https://tempo.example/api/fiches")
    }

    func testSansReseauLaDerniereVersionReste() async throws {
        let api = api()
        serveur.prevoir("GET /api/enseignements", #"[{"id":1,"theme":null,"texte":"Siffler plus tôt","cree_le":"x"}]"#)
        _ = try await api.lire(.enseignements)
        serveur.couper()
        do {
            _ = try await api.lire(.enseignements)
            XCTFail("la lecture aurait dû échouer")
        } catch { XCTAssertEqual(error as? ErreurTempo, .injoignable) }
        let garde = await api.garde(.enseignements)
        XCTAssertEqual(garde?.valeur.map(\.texte), ["Siffler plus tôt"])
        XCTAssertLessThan(abs(try XCTUnwrap(garde).recuLe.timeIntervalSinceNow), 60)
    }

    func testUneModificationMetLeCacheAJour() async throws {
        let api = api()
        serveur.prevoir("DELETE /api/enseignements/3", "[]")
        _ = try await api.oublier(3)
        let garde = await api.garde(.enseignements)
        XCTAssertEqual(garde?.valeur, [])
    }

    private func erreur(statut: Int, _ corps: String, jeton: String? = "jeton") async -> ErreurTempo? {
        serveur.prevoir("GET /api/progres", statut: statut, corps)
        do { _ = try await api(jeton: jeton).lire(.progres) } catch { return error as? ErreurTempo }
        return nil
    }

    func testErreurs() async {
        var e = await erreur(statut: 401, #"{"erreur":"connectez-vous"}"#)
        XCTAssertEqual(e, .deconnecte)
        e = await erreur(statut: 401, #"{"erreur":"mot de passe incorrect"}"#, jeton: nil)
        XCTAssertEqual(e, .refus("mot de passe incorrect", statut: 401))
        e = await erreur(statut: 400, #"{"erreurs":["date","équipe"]}"#)
        XCTAssertEqual(e?.errorDescription, "date, équipe")
        e = await erreur(statut: 502, "<html>")
        XCTAssertEqual(e, .injoignable)
        e = await erreur(statut: 503, #"{"erreur":"personne ne peut répondre"}"#)
        XCTAssertEqual(e, .refus("personne ne peut répondre", statut: 503))
        e = await erreur(statut: 200, "pas du JSON")
        XCTAssertEqual(e, .illisible)
    }

    /// Une réponse illisible ne remplace pas la dernière bonne version.
    func testLeCacheNeGardeQueCeQuiSeLit() async throws {
        let api = api()
        serveur.prevoir("GET /api/fiches", "[]")
        _ = try await api.lire(.fiches)
        serveur.prevoir("GET /api/fiches", "<html>")
        _ = try? await api.lire(.fiches)
        let garde = await api.garde(.fiches)
        XCTAssertEqual(garde?.valeur, [])
    }

    func testCheminsEtCorps() async throws {
        let api = api()
        serveur.prevoir("POST /api/claude/match-3", "{}")
        try await api.demander("Débriefe ce match.", a: .qwen, sujet: .match(3))
        XCTAssertTrue(serveur.recues.last!.corps.contains(#""choix":"qwen""#))
        serveur.prevoir("PUT /api/matchs/3/trace", "null")
        _ = try await api.envoyerTrace(Data("<gpx/>".utf8), nom: "match & test.gpx", match: 3)
        XCTAssertEqual(serveur.recues.last?.url, "https://tempo.example/api/matchs/3/trace?nom=match%20%26%20test.gpx")
        XCTAssertEqual(serveur.recues.last?.corps, "<gpx/>")
        serveur.prevoir("DELETE /api/matchs/3", statut: 204, "")
        try await api.supprimer(3)
        XCTAssertEqual(serveur.recues.last?.methode, "DELETE")
    }

    func testLeSchemaGardeSertSansReseau() async throws {
        let api = api()
        serveur.prevoir("GET /api/fiches/2/schema", "<svg/>")
        _ = try await api.schema(2)
        serveur.couper()
        let svg = try await api.schema(2)
        XCTAssertEqual(String(decoding: svg, as: UTF8.self), "<svg/>")
        do { _ = try await api.schema(9); XCTFail("aucune version gardée") } catch { XCTAssertEqual(error as? ErreurTempo, .injoignable) }
    }

    func testUnCacheParServeurEtParMode() {
        let (a, b) = (URL(string: "https://a.example")!, URL(string: "https://b.example")!)
        let dossiers = [(a, false), (a, true), (b, false)].map { Cache.dossier(dans: dossier, adresse: $0.0, demo: $0.1).lastPathComponent }
        XCTAssertEqual(Set(dossiers).count, 3)
        XCTAssertFalse(dossiers[0].contains("example"))
        XCTAssertEqual(Cache.empreinte("tempo"), Cache.empreinte("tempo"))
    }

    func testBrouillonGardePuisOublie() async {
        let api = api()
        let b = Brouillon(depart: "", bilan: Bilan(texte: "Bon placement", ressenti: 4))
        await api.garder(b, match: 7)
        var relu = await api.brouillon(match: 7)
        XCTAssertEqual(relu, b)
        await api.oublierBrouillon(match: 7)
        relu = await api.brouillon(match: 7)
        XCTAssertNil(relu)
    }

    // MARK: Gestes sans réseau

    func testChecklistSansReseau() async throws {
        let api = api()
        serveur.prevoir("GET /api/matchs/4/preparation", #"["Sifflet"]"#)
        var etapes = try await api.preparation(4)
        XCTAssertEqual(etapes, ["Sifflet"])
        serveur.couper()
        let r = try await api.cocher("Cartons", fait: true, match: 4)
        XCTAssertFalse(r.envoye)
        var attend = await api.checklistEnAttente(4)
        XCTAssertTrue(attend)
        XCTAssertEqual(r.etapes, ["Sifflet", "Cartons"])
        etapes = try await api.cocher("Sifflet", fait: false, match: 4).etapes
        XCTAssertEqual(etapes, ["Cartons"])
        // le réseau revient : les deux gestes partent, dans l'ordre
        serveur.couper(false)
        serveur.prevoir("PUT /api/matchs/4/preparation", #"["Cartons"]"#)
        serveur.prevoir("GET /api/matchs/4/preparation", #"["Cartons"]"#)
        etapes = try await api.preparation(4)
        XCTAssertEqual(etapes, ["Cartons"])
        attend = await api.checklistEnAttente(4)
        XCTAssertFalse(attend)
        let envois = serveur.recues.filter { $0.methode == "PUT" }
        XCTAssertEqual(envois.count, 2)
        XCTAssertTrue(envois[0].corps.contains("Cartons"))
        _ = try await api.preparation(4)
        XCTAssertEqual(serveur.recues.filter { $0.methode == "PUT" }.count, 2)
    }

    /// Un match supprimé ne laisse rien sur l'iPhone, ni gestes qui attendraient pour toujours.
    func testUnMatchSupprimeNeLaisseRien() async throws {
        let api = api()
        serveur.prevoir("GET /api/matchs/3/preparation", #"["Sifflet"]"#)
        serveur.prevoir("GET /api/matchs/3/rapports", "[]")
        serveur.prevoir("GET /api/matchs/3/physique", "null")
        _ = try await api.preparation(3)
        _ = try await api.lire(.rapports(3))
        _ = try await api.lire(.physique(3))
        serveur.couper()
        _ = try await api.cocher("Cartons", fait: true, match: 3)
        _ = try await api.cocher("Cartons", fait: true, match: 4)
        await api.garder(Brouillon(depart: "", bilan: Bilan(texte: "x", ressenti: nil)), match: 3)
        // pas supprimé : rien n'est oublié
        try? await api.supprimer(3)
        var attend = await api.checklistEnAttente(3)
        XCTAssertTrue(attend)
        serveur.couper(false)
        serveur.prevoir("DELETE /api/matchs/3", statut: 204, "")
        try await api.supprimer(3)
        attend = await api.checklistEnAttente(3)
        XCTAssertFalse(attend)
        attend = await api.checklistEnAttente(4)
        XCTAssertTrue(attend)
        let restes = await (api.garde(.preparation(3)) == nil, api.garde(.rapports(3)) == nil, api.garde(.physique(3)) == nil, api.brouillon(match: 3) == nil)
        XCTAssertTrue(restes == (true, true, true, true))
    }

    func testUneCocheRefuseeNEstPasRenvoyee() async throws {
        let api = api()
        do { _ = try await api.cocher("Sifflet", fait: true, match: 9); XCTFail("refus attendu") } catch { XCTAssertEqual(error as? ErreurTempo, .refus("route inconnue", statut: 404)) }
        let etapes = await api.preparationGardee(9)
        XCTAssertEqual(etapes, [])
    }

    func testReponsesDuQuizSansReseau() async throws {
        let api = api()
        serveur.couper()
        for (question, juste) in [(1, true), (2, false), (1, true)] {
            let envoye = try await api.repondre(question, juste: juste)
            XCTAssertFalse(envoye)
        }
        serveur.couper(false)
        for n in 1...3 { serveur.prevoir("POST /api/quiz/\(n)/reponses", statut: 201, "{}") }
        let envoye = try await api.repondre(3, juste: true, choisi: "Pénalty")
        XCTAssertTrue(envoye)
        XCTAssertEqual(serveur.recues.map { $0.url.split(separator: "/").dropLast().last }, ["1", "2", "1", "3"])
    }

    func testDesReponsesRapidesNePartentQuUneFois() async throws {
        let api = api()
        for n in 1...8 { serveur.prevoir("POST /api/quiz/\(n)/reponses", statut: 201, "{}") }
        try await withThrowingTaskGroup(of: Bool.self) { groupe in
            for n in 1...8 { groupe.addTask { try await api.repondre(n, juste: true) } }
            for try await envoye in groupe { XCTAssertTrue(envoye) }
        }
        XCTAssertEqual(serveur.recues.count, 8)
        XCTAssertEqual(Set(serveur.recues.map(\.url)).count, 8)
    }

    func testUnJetonRefuseEstSignale() async {
        final class Temoin: @unchecked Sendable { var vu = 0 }
        let temoin = Temoin()
        serveur.prevoir("GET /api/fiches", statut: 401, #"{"erreur":"connexion requise"}"#)
        let client = Client(adresse: URL(string: "https://tempo.example")!, transport: serveur).avec(jeton: "vieux") { temoin.vu += 1 }
        _ = try? await Api(client: client).lire(.fiches)
        XCTAssertEqual(temoin.vu, 1)
    }

    // MARK: Pages web

    func testProportionDUnSchema() {
        XCTAssertEqual(Schema.proportion(Data(#"<svg width="1600" height="1204" viewBox="0 58 800 400">"#.utf8)), 2)
        XCTAssertEqual(Schema.proportion(Data(#"<?xml version="1.0"?><svg width="300" height="100">"#.utf8)), 3)
        XCTAssertEqual(Schema.proportion(Data("rien".utf8)), 4 / 3)
    }

    func testPageVideo() throws {
        func question(_ video: String) throws -> Question {
            try Exemples.lire(#"{"id":1,"theme":"t","question":"q","choix":["a","b"],"explication":"e","source":"s","ordre":0,"video":"\#(video)","debut":12.5,"arret":20,"juste":null,"le":null}"#)
        }
        let origine = try XCTUnwrap(LecteurVideo.origine(appli: "io.github.Exemple.tempo"))
        XCTAssertEqual(origine.absoluteString, "https://io.github.exemple.tempo")
        let page = try XCTUnwrap(LecteurVideo.page(question("abc_DEF-123"), origine: origine))
        XCTAssertTrue(page.contains("videoId: 'abc_DEF-123'"))
        XCTAssertTrue(page.contains("origin: 'https://io.github.exemple.tempo'"))
        XCTAssertNil(LecteurVideo.page(try question("';alert(1)'"), origine: origine))
    }
}
