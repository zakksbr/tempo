import XCTest
@testable import TempoKit

final class EchangesTests: XCTestCase {
    private func echange(_ id: Int, etat: String = "pret", debrief: String = "", valide: Int = 0, choix: String = "claude", par: String = "\"claude\"",
                         debut: String = "null", aGarder: String = "[]") throws -> Echange {
        try Exemples.lire("""
        {"id":\(id),"sujet":"match-1","match_id":1,"question":"Q","etat":"\(etat)","reponse":"","debrief":"\(debrief)","valide":\(valide),"erreur":null,
         "choix":"\(choix)","par":\(par),"cree_le":"x","debut_le":\(debut),"fini_le":null,"aGarder":\(aGarder)}
        """)
    }

    func testPropositionLaPlusRecenteDeChaqueGenre() throws {
        let liste = [
            try echange(1, aGarder: #"[{"type":"exercice","theme":"parole","texte":"ancien","etat":"garde"},{"type":"critere","critere":"lois","niveau":3,"texte":"r","etat":"garde"}]"#),
            try echange(2, aGarder: #"[{"type":"critere","critere":"courage","niveau":2,"texte":"Hésitation.","etat":"propose"},{"type":"exercice","theme":"parole","texte":"nouveau","etat":"propose"},{"type":"retenir","theme":null,"texte":"non","etat":"ecarte"}]"#),
        ]
        let p = liste.propositions
        XCTAssertEqual(p.map(\.proposition.phrase), ["nouveau", "Courage et prises de responsabilités passe en « point à améliorer ». Hésitation."])
        XCTAssertEqual(p.map(\.echange), [2, 2])
        XCTAssertEqual(p.map(\.position), [1, 0])
        XCTAssertTrue(liste.resteAGarder)
    }

    func testCeQuiResteAValider() throws {
        let propose = Note(critere: "lois", niveau: .acquis, auteur: .propose)
        XCTAssertTrue([Echange]().aValider(notes: [propose]))
        XCTAssertFalse([Echange]().aValider(notes: [Note(critere: "lois", niveau: .acquis)]))
        XCTAssertTrue(try [echange(1, debrief: "Texte")].aValider(notes: []))
        XCTAssertFalse(try [echange(1, debrief: "Texte", valide: 1)].aValider(notes: []))
        // rien à valider tant qu'une réponse s'écrit
        XCTAssertFalse(try [echange(1, etat: "en_cours")].aValider(notes: [propose]))
    }

    func testPhrasesDAttente() throws {
        let debut = "\"2026-12-20T10:00:00.000Z\""
        let t = Exemples.maintenant + 65
        XCTAssertEqual(try echange(1, etat: "attente", par: "null").phraseAttente(maintenant: t), "Une autre demande se termine.")
        XCTAssertEqual(try echange(1, etat: "en_cours", debut: debut).phraseAttente(maintenant: t), "Claude écrit, 1 min 05.")
        XCTAssertEqual(try echange(1, etat: "en_cours", par: "\"qwen\"", debut: debut).phraseAttente(maintenant: t),
                       "Qwen écrit à la place de Claude, 1 min 05. Comptez plusieurs minutes, vous pouvez fermer l'appli.")
    }

    func testSignature() throws {
        XCTAssertNil(try echange(1).signature)
        XCTAssertEqual(try echange(1, par: "\"qwen\"").signature, "Écrit par Qwen, Claude n'était pas disponible.")
        XCTAssertEqual(try echange(1, choix: "qwen", par: "\"qwen\"").signature, "Écrit par Qwen.")
    }

    func testRapport() throws {
        let r: Rapport = try Exemples.lire(#"{"id":1,"match_id":1,"type":"rapport","titre":"12' rouge","etat":"pret","resultat":{"texte":"À la [à préciser] minute","aVerifier":["14","22"]},"erreur":null,"choix":"claude","par":"claude","debut_le":null,"fini_le":"x"}"#)
        XCTAssertEqual(r.alerteNombres, "À vérifier : 14, 22 ne figurent pas dans vos notes.")
        XCTAssertEqual(Rapport.alerteTrous("[À préciser : lieu] puis [à préciser]"), "2 informations manquent, à compléter entre crochets.")
        XCTAssertNil(Rapport.alerteTrous("complet"))
        let enCours: Rapport = try Exemples.lire(#"{"id":2,"titre":"Observations","etat":"attente","resultat":null,"erreur":null,"choix":"qwen","par":null,"debut_le":null,"fini_le":null}"#)
        XCTAssertTrue(enCours.enAttente)
    }

    func testDemandesReconnuesParLeServeur() {
        XCTAssertTrue(DemandesToutesFaites.debrief.contient("Refais ce débrief."))
        XCTAssertFalse(DemandesToutesFaites.debrief.contient("Le carton était à la 30e"))
    }

    func testSuivi() throws {
        let suivi: Suivi = try Exemples.lire(#"{"debriefs":[{"match_id":1,"theme":"parole","constat":"c","a_travailler":""},{"match_id":2,"theme":"parole","constat":"","a_travailler":""}],"notes":[{"match_id":1,"critere":"lois","niveau":2,"auteur":"arbitre","raison":"r1"},{"match_id":2,"critere":"lois","niveau":4,"auteur":"observateur","raison":""}],"niveaux":{"lois":3},"conseils":[{"id":1,"theme":"parole","type":"exercice","texte":"t","fait":false,"cree_le":"x"}]}"#)
        let matchs = [try Exemples.deListe(id: 1, date: "2026-12-05T15:00", aVenir: false), try Exemples.deListe(id: 2, date: "2026-12-12T15:00", aVenir: false)]
        XCTAssertEqual(suivi.historique(critere: "lois", matchs: matchs).map(\.note.niveau), [.pointFort, .aAmeliorer])
        XCTAssertEqual(suivi.constats(theme: "parole", matchs: matchs).map(\.match.id), [1])
        let groupes = GroupeCriteres.ranger(Regles.criteres, niveaux: suivi.niveaux)
        XCTAssertEqual(groupes.map(\.titre), ["Qualités acquises", "Pas encore notés"])
        XCTAssertEqual(groupes[1].criteres.count, 19)
    }

    func testProgres() throws {
        let p: Progres = try Exemples.lire(#"{"priorites":[{"critere":"courage","theme":"discipline","raison":"Le 12/12 : hésitation","exercices":[]}],"debriefsRetenus":2}"#)
        XCTAssertEqual(p.priorites[0].enTete, "Le 12/12 : hésitation")
        XCTAssertTrue(p.memoire.hasPrefix("2 débriefs validés."))
    }
}
