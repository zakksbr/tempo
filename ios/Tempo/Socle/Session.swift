import Foundation
import Observation
import TempoKit

/// Accès au serveur : l'adresse reste sur l'iPhone, le jeton dans le trousseau.
@MainActor
@Observable
final class Session {
    /// Présent une fois connecté.
    private(set) var tempo: Tempo?
    /// Serveur choisi, avant la connexion.
    private(set) var adresse: URL?
    /// Pourquoi l'écran de connexion est revenu.
    private(set) var avis: String?

    private static let cleAdresse = "adresse"
    private static let cleDemo = "demo"

    init() {
        adresse = UserDefaults.standard.string(forKey: Self.cleAdresse).flatMap { try? AdresseServeur.lire($0) }
        // le trousseau survit à la suppression de l'appli : sans adresse, son jeton ne sert plus
        guard let adresse else {
            Trousseau.effacer()
            return
        }
        if let jeton = Trousseau.lire() {
            ouvrir(Client(adresse: adresse), jeton: jeton, demo: UserDefaults.standard.bool(forKey: Self.cleDemo))
        }
    }

    /// Vérifie qu'un serveur Tempo répond, puis retient son adresse.
    func choisir(_ saisie: String) async throws -> Compte {
        let url = try AdresseServeur.lire(saisie)
        let compte = try await Client(adresse: url).compte()
        adresse = url
        UserDefaults.standard.set(url.absoluteString, forKey: Self.cleAdresse)
        return compte
    }

    func changerDeServeur() {
        adresse = nil
        avis = nil
        UserDefaults.standard.removeObject(forKey: Self.cleAdresse)
    }

    func entrer(_ entree: Entree) async throws {
        guard let adresse else { throw ErreurTempo.adresse }
        let client = Client(adresse: adresse)
        let jeton = try await client.entrer(entree)
        let demo = entree == .demo
        Trousseau.ecrire(jeton)
        UserDefaults.standard.set(demo, forKey: Self.cleDemo)
        avis = nil
        ouvrir(client, jeton: jeton, demo: demo)
    }

    /// Déconnexion voulue : les données gardées sur l'iPhone partent avec le jeton.
    func quitter() async {
        guard let sortant = tempo else { return }
        try? await sortant.api.client.sortir()
        await sortant.api.cache?.vider()
        fermer(avis: nil)
    }

    private func ouvrir(_ client: Client, jeton: String, demo: Bool) {
        let connecte = client.avec(jeton: jeton) { [weak self] in
            Task { @MainActor [weak self] in self?.expirer(jeton) }
        }
        let racine = URL.applicationSupportDirectory.appending(path: "Tempo", directoryHint: .isDirectory)
        let cache = Cache(dossier: Cache.dossier(dans: racine, adresse: client.adresse, demo: demo))
        tempo = Tempo(api: Api(client: connecte, cache: cache), demo: demo)
    }

    /// Jeton refusé : retour à la connexion, les données gardées restent pour la suite.
    private func expirer(_ jeton: String) {
        guard tempo?.api.client.jeton == jeton else { return }
        fermer(avis: "Votre connexion a expiré.")
    }

    private func fermer(avis: String?) {
        Trousseau.effacer()
        UserDefaults.standard.removeObject(forKey: Self.cleDemo)
        self.avis = avis
        tempo = nil
    }
}
