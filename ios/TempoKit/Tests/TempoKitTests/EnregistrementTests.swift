import XCTest
@testable import TempoKit

final class EnregistrementTests: XCTestCase {
    private actor Recus {
        private(set) var textes: [String] = []
        private var pannes = 0
        func tomberEnPanne(_ fois: Int) { pannes = fois }
        func recevoir(_ t: String) throws {
            if pannes > 0 { pannes -= 1; throw ErreurTempo.injoignable }
            textes.append(t)
        }
    }

    @MainActor func testUnSeulEnvoiApresLaFrappe() async throws {
        let recus = Recus()
        let e = Enregistrement<String>(delai: .milliseconds(30), envoyer: { try await recus.recevoir($0) }, surEtat: { _ in })
        for t in ["B", "Bo", "Bon"] { e.noter(t) }
        try await Task.sleep(for: .milliseconds(300))
        let textes = await recus.textes
        XCTAssertEqual(textes, ["Bon"])
    }

    @MainActor func testLeTexteResteApresUnEchec() async {
        let recus = Recus()
        await recus.tomberEnPanne(1)
        var etats: [Enregistrement<String>.Etat] = []
        let e = Enregistrement<String>(delai: .seconds(60), envoyer: { try await recus.recevoir($0) }, surEtat: { etats.append($0) })
        e.noter("Bon")
        await e.vider()
        XCTAssertEqual(etats.last, .echec("serveur injoignable, vérifiez le réseau et Tailscale"))
        await e.vider()
        XCTAssertEqual(etats.last, .enregistre)
        await e.vider()
        let textes = await recus.textes
        XCTAssertEqual(textes, ["Bon"])
    }

    func testBrouillonRepris() {
        let b = Brouillon(depart: "Avant", bilan: Bilan(texte: "Avant, puis après", ressenti: 3))
        XCTAssertEqual(b.reprendre(serveur: "Avant"), b.bilan)
        // un autre texte est arrivé sur le serveur : rien n'est perdu
        XCTAssertEqual(b.reprendre(serveur: "Avant\nAjout de Claude").texte, "Avant\nAjout de Claude\nAvant, puis après")
        XCTAssertEqual(b.reprendre(serveur: "Avant, puis après, et encore").texte, "Avant, puis après, et encore")
    }
}
