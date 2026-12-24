import Foundation
#if canImport(FoundationNetworking)
import FoundationNetworking
#endif

public enum ErreurTempo: Error, Equatable, LocalizedError {
    /// Pas de réponse : pas de réseau, Tailscale coupé, serveur arrêté.
    case injoignable
    /// Jeton absent ou refusé : retour à l'écran de connexion.
    case deconnecte
    /// Refus expliqué par le serveur.
    case refus(String, statut: Int)
    case illisible
    case adresse

    public var errorDescription: String? {
        switch self {
        case .injoignable: return "serveur injoignable, vérifiez le réseau et Tailscale"
        case .deconnecte: return "connexion expirée"
        case .refus(let message, _): return message
        case .illisible: return "réponse du serveur illisible"
        case .adresse: return "adresse du serveur incorrecte"
        }
    }
}

extension Error {
    /// Demande abandonnée parce que l'écran s'est fermé : rien à signaler.
    public var estAnnulation: Bool { self is CancellationError || (self as? URLError)?.code == .cancelled }

    public var phrase: String { (self as? ErreurTempo)?.errorDescription ?? localizedDescription }
}

/// Adresse du serveur, tapée dans l'écran de connexion.
public enum AdresseServeur {
    /// « tempo.exemple.fr/ » -> https://tempo.exemple.fr. Le mot de passe ne part jamais en clair :
    /// http n'est accepté que pour un serveur lancé sur le même ordinateur que le simulateur.
    public static func lire(_ saisie: String) throws -> URL {
        var texte = saisie.trimmingCharacters(in: .whitespacesAndNewlines)
        if !texte.contains("://") { texte = "https://\(texte)" }
        guard var c = URLComponents(string: texte), let hote = c.host, !hote.isEmpty, let schema = c.scheme?.lowercased(),
              c.user == nil, c.password == nil else { throw ErreurTempo.adresse }
        // adresse copiée depuis le navigateur : la page ouverte ne compte pas
        (c.query, c.fragment) = (nil, nil)
        while c.path.hasSuffix("/") { c.path.removeLast() }
        guard let url = c.url else { throw ErreurTempo.adresse }
        let local = hote == "localhost" || hote == "127.0.0.1"
        guard schema == "https" || (schema == "http" && local) else { throw ErreurTempo.adresse }
        return url
    }
}

/// Ce qui envoie les demandes : URLSession, ou un faux serveur dans les tests.
public protocol Transport: Sendable {
    func envoyer(_ demande: URLRequest) async throws -> (Data, Int)
}

public struct TransportReseau: Transport {
    private let session: URLSession

    public init(attente: TimeInterval = 15) {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = attente
        c.requestCachePolicy = .reloadIgnoringLocalCacheData
        c.urlCache = nil
        c.httpShouldSetCookies = false
        c.httpCookieAcceptPolicy = .never
        session = URLSession(configuration: c)
    }

    public func envoyer(_ demande: URLRequest) async throws -> (Data, Int) {
        let tache = Tache()
        return try await withTaskCancellationHandler {
            try await withCheckedThrowingContinuation { suite in
                let t = session.dataTask(with: demande) { donnees, reponse, erreur in
                    if let http = reponse as? HTTPURLResponse, erreur == nil {
                        suite.resume(returning: (donnees ?? Data(), http.statusCode))
                    } else {
                        suite.resume(throwing: erreur ?? ErreurTempo.injoignable)
                    }
                }
                tache.lancer(t)
            }
        } onCancel: {
            tache.annuler()
        }
    }

    /// Tâche réseau, annulée avec l'écran qui l'attend, même si l'annulation arrive avant son départ.
    private final class Tache: @unchecked Sendable {
        private let verrou = NSLock()
        private var tache: URLSessionDataTask?
        private var annulee = false

        func lancer(_ t: URLSessionDataTask) {
            verrou.lock()
            tache = t
            let arretee = annulee
            verrou.unlock()
            t.resume()
            if arretee { t.cancel() }
        }

        func annuler() {
            verrou.lock()
            annulee = true
            let t = tache
            verrou.unlock()
            t?.cancel()
        }
    }
}

/// Une demande au serveur : chemin, méthode et corps.
public struct Demande: Sendable {
    public enum Methode: String, Sendable { case get = "GET", post = "POST", put = "PUT", delete = "DELETE" }
    public enum Corps: Sendable {
        case json(Valeur)
        /// Contenu d'un fichier Garmin.
        case fichier(Data)
    }

    var methode: Methode
    var chemin: String
    var parametres: [String: String] = [:]
    var corps: Corps?
    var attente: TimeInterval?

    init(_ methode: Methode, _ chemin: String, _ corps: Valeur? = nil) {
        (self.methode, self.chemin) = (methode, chemin)
        self.corps = corps.map(Corps.json)
    }
}

/// Client HTTP de l'API de Tempo.
public struct Client: Sendable {
    public let adresse: URL
    public let jeton: String?
    private let transport: any Transport
    private let surDeconnexion: (@Sendable () -> Void)?

    /// `surDeconnexion` : appelée quand le serveur ne reconnaît plus le jeton.
    public init(adresse: URL, jeton: String? = nil, transport: any Transport = TransportReseau(), surDeconnexion: (@Sendable () -> Void)? = nil) {
        (self.adresse, self.jeton, self.transport, self.surDeconnexion) = (adresse, jeton, transport, surDeconnexion)
    }

    public func avec(jeton: String?, surDeconnexion: (@Sendable () -> Void)? = nil) -> Client {
        Client(adresse: adresse, jeton: jeton, transport: transport, surDeconnexion: surDeconnexion)
    }

    func requete(_ d: Demande) throws -> URLRequest {
        guard var c = URLComponents(url: adresse, resolvingAgainstBaseURL: false) else { throw ErreurTempo.adresse }
        c.path += d.chemin
        if !d.parametres.isEmpty { c.queryItems = d.parametres.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) } }
        guard let url = c.url else { throw ErreurTempo.adresse }
        var r = URLRequest(url: url)
        r.httpMethod = d.methode.rawValue
        if let attente = d.attente { r.timeoutInterval = attente }
        if let jeton { r.setValue("Bearer \(jeton)", forHTTPHeaderField: "Authorization") }
        switch d.corps {
        case .json(let valeur):
            r.httpBody = try JSONEncoder().encode(valeur)
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        case .fichier(let contenu):
            r.httpBody = contenu
            r.setValue("application/xml", forHTTPHeaderField: "Content-Type")
        case nil: break
        }
        return r
    }

    private struct Refus: Decodable {
        let erreur: String?
        let erreurs: [String]?
    }

    /// Réponse brute, ou l'erreur expliquée par le serveur.
    @discardableResult
    public func envoyer(_ d: Demande) async throws -> Data {
        let (donnees, statut): (Data, Int)
        do {
            (donnees, statut) = try await transport.envoyer(requete(d))
        } catch let erreur where erreur.estAnnulation {
            throw CancellationError()
        } catch let erreur as ErreurTempo {
            throw erreur
        } catch {
            throw ErreurTempo.injoignable
        }
        if (200..<300).contains(statut) { return donnees }
        let refus = try? JSONDecoder().decode(Refus.self, from: donnees)
        let message = refus?.erreurs?.joined(separator: ", ") ?? refus?.erreur
        // mot de passe refusé : l'explication compte plus que le code
        if statut == 401, jeton != nil || message == nil {
            surDeconnexion?()
            throw ErreurTempo.deconnecte
        }
        // un relais devant le serveur arrêté répond à sa place
        if message == nil, [502, 503, 504].contains(statut) { throw ErreurTempo.injoignable }
        throw ErreurTempo.refus(message ?? "erreur \(statut)", statut: statut)
    }

    public func demander<T: Decodable>(_ d: Demande, _ type: T.Type = T.self) async throws -> T {
        try Self.lire(await envoyer(d))
    }

    static func lire<T: Decodable>(_ donnees: Data) throws -> T {
        do { return try JSONDecoder().decode(T.self, from: donnees) } catch { throw ErreurTempo.illisible }
    }
}
