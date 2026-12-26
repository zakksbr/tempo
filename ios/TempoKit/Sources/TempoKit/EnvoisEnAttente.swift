import Foundation

/// Gestes faits sans réseau : étapes cochées au vestiaire, réponses du quiz. Gardés sur l'iPhone,
/// ils partent dès que le serveur répond.
struct EnvoisEnAttente: Codable, Sendable {
    struct Coche: Codable, Hashable, Sendable {
        let match: Int
        let etape: String
        let fait: Bool
    }

    struct ReponseQuiz: Codable, Hashable, Sendable {
        let question: Int
        let juste: Bool
        /// Choix donné, nil pour une question ouverte.
        let choisi: String?
    }

    var coches: [Coche] = []
    var reponses: [ReponseQuiz] = []
}

extension Api {
    private static let enAttente = "envois-en-attente"

    private func changerAttente(_ changer: @escaping @Sendable (inout EnvoisEnAttente) -> Void) async -> EnvoisEnAttente {
        await cache?.modifier(Self.enAttente, depart: EnvoisEnAttente(), changer) ?? EnvoisEnAttente()
    }

    private func chacunSonTour(_ envoi: @escaping @Sendable () async throws -> Bool) async throws -> Bool {
        guard let cache else { return try await envoi() }
        return try await cache.chacunSonTour(envoi)
    }

    /// Sans réseau ou déconnecté, le geste attend. Un refus du serveur est définitif : le geste est oublié et signalé.
    private func attend(_ erreur: any Error) -> Bool { [.injoignable, .deconnecte].contains(erreur as? ErreurTempo) || erreur.estAnnulation }

    // MARK: Checklist

    /// Étapes cochées, y compris celles qui attendent le réseau.
    public func preparationGardee(_ match: Int) async -> [String] {
        let recues = await garde(.preparation(match))?.valeur ?? []
        return Self.appliquer(await changerAttente { _ in }.coches.filter { $0.match == match }, a: recues)
    }

    /// Vrai si des gestes attendent le réseau.
    public func checklistEnAttente(_ match: Int) async -> Bool { await changerAttente { _ in }.coches.contains { $0.match == match } }

    private static func appliquer(_ coches: [EnvoisEnAttente.Coche], a etapes: [String]) -> [String] {
        coches.reduce(etapes) { liste, c in liste.filter { $0 != c.etape } + (c.fait ? [c.etape] : []) }
    }

    /// Coche ou décoche une étape. Renvoie la liste à jour, et vrai si elle est sur le serveur.
    public func cocher(_ etape: String, fait: Bool, match: Int) async throws -> (etapes: [String], envoye: Bool) {
        let coche = EnvoisEnAttente.Coche(match: match, etape: etape, fait: fait)
        _ = await changerAttente { a in
            a.coches.removeAll { $0.match == match && $0.etape == etape }
            a.coches.append(coche)
        }
        let envoye = try await envoyerLesCoches(match)
        return (await preparationGardee(match), envoye)
    }

    /// Checklist du serveur, une fois les gestes en attente envoyés.
    public func preparation(_ match: Int) async throws -> [String] {
        guard try await envoyerLesCoches(match) else { throw ErreurTempo.injoignable }
        _ = try await lire(.preparation(match))
        return await preparationGardee(match)
    }

    private func envoyerLesCoches(_ match: Int) async throws -> Bool { try await chacunSonTour { try await envoyerUneAUne(match) } }

    private func envoyerUneAUne(_ match: Int) async throws -> Bool {
        for c in await changerAttente({ _ in }).coches where c.match == match {
            do {
                _ = try await remplacer(.preparation(match), par: Demande(.put, "/api/matchs/\(match)/preparation", .objet(["etape": .texte(c.etape), "fait": .vrai(c.fait)])))
                _ = await changerAttente { $0.coches.removeAll { $0 == c } }
            } catch where attend(error) {
                return false
            } catch {
                _ = await changerAttente { $0.coches.removeAll { $0 == c } }
                throw error
            }
        }
        return true
    }

    func oublierLesCoches(match: Int) async { _ = await changerAttente { $0.coches.removeAll { $0.match == match } } }

    // MARK: Quiz

    /// Note une réponse. Faux si elle attend le réseau.
    public func repondre(_ question: Int, juste: Bool, choisi: String? = nil) async throws -> Bool {
        _ = await changerAttente { $0.reponses.append(.init(question: question, juste: juste, choisi: choisi)) }
        return try await envoyerLesReponses()
    }

    /// Envoie les réponses en attente, dans l'ordre où elles ont été données.
    @discardableResult
    public func envoyerLesReponses() async throws -> Bool { try await chacunSonTour { try await envoyerDansLOrdre() } }

    private func envoyerDansLOrdre() async throws -> Bool {
        for r in await changerAttente({ _ in }).reponses {
            do {
                var corps: [String: Valeur] = ["juste": .vrai(r.juste)]
                if let choisi = r.choisi { corps["choisi"] = .texte(choisi) }
                try await client.envoyer(Demande(.post, "/api/quiz/\(r.question)/reponses", .objet(corps)))
                await retirer(r)
            } catch where attend(error) {
                return false
            } catch {
                await retirer(r)
                throw error
            }
        }
        return true
    }

    private func retirer(_ r: EnvoisEnAttente.ReponseQuiz) async {
        _ = await changerAttente { a in if let i = a.reponses.firstIndex(of: r) { a.reponses.remove(at: i) } }
    }
}
