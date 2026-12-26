import Foundation

/// Donnée lisible sur le serveur, et gardée pour le mode hors ligne.
public struct Ressource<T: Decodable & Sendable>: Hashable, Sendable {
    public let chemin: String
    init(_ chemin: String) { self.chemin = chemin }
}

extension Ressource where T == [MatchDeListe] { public static var matchs: Self { .init("/api/matchs") } }
extension Ressource where T == DetailMatch { public static func match(_ id: Int) -> Self { .init("/api/matchs/\(id)") } }
extension Ressource where T == AnalysePhysique { public static func physique(_ id: Int) -> Self { .init("/api/matchs/\(id)/physique") } }
extension Ressource where T == [String] { public static func preparation(_ id: Int) -> Self { .init("/api/matchs/\(id)/preparation") } }
extension Ressource where T == [Rapport] { public static func rapports(_ id: Int) -> Self { .init("/api/matchs/\(id)/rapports") } }
extension Ressource where T == Suivi { public static var suivi: Self { .init("/api/debriefs") } }
extension Ressource where T == Progres { public static var progres: Self { .init("/api/progres") } }
extension Ressource where T == [Enseignement] { public static var enseignements: Self { .init("/api/enseignements") } }
extension Ressource where T == [Fiche] { public static var fiches: Self { .init("/api/fiches") } }
extension Ressource where T == [Question] { public static var quiz: Self { .init("/api/quiz") } }
extension Ressource where T == EtatMontre { public static var montre: Self { .init("/api/montre") } }
extension Ressource where T == Branches { public static var branches: Self { .init("/api/claude") } }
extension Ressource where T == [Echange] { public static func discussion(_ sujet: Sujet) -> Self { .init("/api/claude/\(sujet.cle)") } }

/// Ce dont on parle avec Claude ou Qwen.
public enum Sujet: Hashable, Sendable {
    case saison
    case match(Int)
    var cle: String {
        switch self {
        case .saison: return "saison"
        case .match(let id): return "match-\(id)"
        }
    }
}

/// Accès à Tempo : lectures gardées dans le cache, et modifications.
public struct Api: Sendable {
    public let client: Client
    public let cache: Cache?

    public init(client: Client, cache: Cache? = nil) { (self.client, self.cache) = (client, cache) }

    // MARK: Lecture

    /// Dernière version reçue, sans réseau.
    public func garde<T>(_ r: Ressource<T>) async -> (valeur: T, recuLe: Date)? {
        guard let (donnees, date) = await cache?.lire(r.chemin), let valeur: T = try? Client.lire(donnees) else { return nil }
        return (valeur, date)
    }

    /// Version du serveur, gardée pour la suite.
    public func lire<T>(_ r: Ressource<T>) async throws -> T {
        let donnees = try await client.envoyer(Demande(.get, r.chemin))
        let valeur: T = try Client.lire(donnees)
        await cache?.ecrire(r.chemin, donnees)
        return valeur
    }

    /// Modification dont la réponse est la nouvelle version d'une ressource.
    func remplacer<T>(_ r: Ressource<T>, par d: Demande) async throws -> T {
        let donnees = try await client.envoyer(d)
        let valeur: T = try Client.lire(donnees)
        await cache?.ecrire(r.chemin, donnees)
        return valeur
    }

    private static func schema(_ fiche: Int) -> String { "/api/fiches/\(fiche)/schema" }

    /// Schéma SVG d'une fiche : la version gardée d'abord, il change rarement.
    public func schema(_ fiche: Int) async throws -> Data {
        let chemin = Self.schema(fiche)
        do {
            let svg = try await client.envoyer(Demande(.get, chemin))
            await cache?.ecrire(chemin, svg)
            return svg
        } catch {
            guard let garde = await cache?.lire(chemin) else { throw error }
            return garde.donnees
        }
    }

    public func schemaGarde(_ fiche: Int) async -> Data? { await cache?.lire(Self.schema(fiche))?.donnees }

    /// Tout ce qui sert au bord du terrain, reçu d'avance pour l'avoir sans réseau.
    public func preparerHorsLigne() async {
        async let accueil = try? lire(.accueil)
        async let fiches = try? lire(.fiches)
        async let quiz = try? lire(.quiz)
        async let suivi = try? lire(.suivi)
        async let progres = try? lire(.progres)
        let matchs = try? await lire(.matchs)
        if let prochain = matchs?.prochain {
            _ = try? await lire(.match(prochain.id))
            _ = try? await lire(.preparation(prochain.id))
        }
        _ = await (accueil, quiz, suivi, progres)
        for fiche in await fiches ?? [] where fiche.avecSchema {
            if Task.isCancelled { return }
            if await schemaGarde(fiche.id) == nil { _ = try? await schema(fiche.id) }
        }
    }

    // MARK: Matchs

    public func creer(_ fiche: FicheMatch) async throws -> Match { try await client.demander(Demande(.post, "/api/matchs", fiche.corps)) }
    public func modifier(_ id: Int, _ fiche: FicheMatch) async throws -> Match { try await client.demander(Demande(.put, "/api/matchs/\(id)", fiche.corps)) }
    public func supprimer(_ id: Int) async throws {
        try await client.envoyer(Demande(.delete, "/api/matchs/\(id)"))
        for chemin in [Ressource.match(id).chemin, Ressource.physique(id).chemin, Ressource.preparation(id).chemin, Ressource.rapports(id).chemin, Ressource.discussion(.match(id)).chemin] {
            await cache?.oublier(chemin)
        }
        await oublierBrouillon(match: id)
        await oublierLesCoches(match: id)
    }

    public func noterBilan(_ id: Int, _ bilan: Bilan) async throws {
        try await client.envoyer(Demande(.put, "/api/matchs/\(id)/bilan", .objet(["bilan": .texte(bilan.texte), "ressenti": .entier(bilan.ressenti)])))
    }

    /// Compte rendu en Markdown.
    public func export(_ id: Int) async throws -> String {
        String(decoding: try await client.envoyer(Demande(.get, "/api/matchs/\(id)/export")), as: UTF8.self)
    }

    // MARK: Timeline

    public func ajouter(_ e: SaisieEvenement, match id: Int) async throws -> DetailMatch {
        try await remplacer(.match(id), par: Demande(.post, "/api/matchs/\(id)/evenements", e.corps))
    }
    public func corriger(_ n: Int, _ e: SaisieEvenement, match id: Int) async throws -> DetailMatch {
        try await remplacer(.match(id), par: Demande(.put, "/api/matchs/\(id)/evenements/\(n)", e.corps))
    }
    public func supprimer(evenement n: Int, match id: Int) async throws -> DetailMatch {
        try await remplacer(.match(id), par: Demande(.delete, "/api/matchs/\(id)/evenements/\(n)"))
    }
    /// Retour à la timeline envoyée par la montre.
    public func retablirTimeline(_ id: Int) async throws -> DetailMatch {
        try await remplacer(.match(id), par: Demande(.delete, "/api/matchs/\(id)/evenements"))
    }

    // MARK: Physique

    public func envoyerTrace(_ contenu: Data, nom: String, match id: Int) async throws -> AnalysePhysique {
        var d = Demande(.put, "/api/matchs/\(id)/trace")
        d.parametres = ["nom": nom]
        d.corps = .fichier(contenu)
        d.attente = 120
        return try await remplacer(.physique(id), par: d)
    }
    public func regler(_ reglages: ReglagesPhysique, match id: Int) async throws -> AnalysePhysique {
        try await remplacer(.physique(id), par: Demande(.put, "/api/matchs/\(id)/trace/reglages", reglages.corps))
    }
    /// Terrain et heures calculés de nouveau, sans les corrections.
    public func recalculer(_ id: Int) async throws -> AnalysePhysique {
        try await remplacer(.physique(id), par: Demande(.put, "/api/matchs/\(id)/trace/reglages", .objet(["terrain": .nul, "periodes": .nul])))
    }

    // MARK: Débrief et grille

    /// Niveau nil : note effacée.
    public func noter(critere: String, niveau: Niveau?, raison: String, match id: Int) async throws {
        try await client.envoyer(Demande(.put, "/api/matchs/\(id)/notes/\(critere)", .objet([
            "niveau": .entier(niveau?.rawValue), "raison": .texte(raison), "auteur": .texte("arbitre"),
        ])))
    }

    private struct Validation: Decodable { let notes: [Note] }
    public func validerDebrief(_ id: Int) async throws -> [Note] {
        try await client.demander(Demande(.post, "/api/matchs/\(id)/valider"), Validation.self).notes
    }

    // MARK: Claude et Qwen

    public func demander(_ question: String, a choix: Redacteur, sujet: Sujet) async throws {
        try await client.envoyer(Demande(.post, "/api/claude/\(sujet.cle)", .objet(["question": .texte(question), "choix": .texte(choix.rawValue)])))
    }
    public func traiter(_ p: PropositionAffichee, garder: Bool) async throws {
        try await client.envoyer(Demande(.put, "/api/claude/echanges/\(p.echange)/a-garder/\(p.position)", .objet(["garder": .vrai(garder)])))
    }
    public func effacer(echange id: Int) async throws { try await client.envoyer(Demande(.delete, "/api/claude/echanges/\(id)")) }

    // MARK: Rapports

    public func rediger(faits: String, evenement: Int?, a choix: Redacteur, match id: Int) async throws {
        try await client.envoyer(Demande(.post, "/api/matchs/\(id)/rapports", .objet([
            "evenement": .entier(evenement), "faits": .texte(faits), "choix": .texte(choix.rawValue),
        ])))
    }
    public func retoucher(rapport id: Int, _ texte: String) async throws { try await client.envoyer(Demande(.put, "/api/rapports/\(id)", .objet(["texte": .texte(texte)]))) }
    public func relancer(rapport id: Int, a choix: Redacteur) async throws {
        try await client.envoyer(Demande(.post, "/api/rapports/\(id)/relancer", .objet(["choix": .texte(choix.rawValue)])))
    }
    public func effacer(rapport id: Int) async throws { try await client.envoyer(Demande(.delete, "/api/rapports/\(id)")) }

    // MARK: Progrès

    public func ajouterConseil(theme: String, type: TypeConseil, texte: String) async throws {
        try await client.envoyer(Demande(.post, "/api/conseils", .objet(["theme": .texte(theme), "type": .texte(type.rawValue), "texte": .texte(texte)])))
    }
    public func modifierConseil(_ id: Int, texte: String) async throws { try await client.envoyer(Demande(.put, "/api/conseils/\(id)", .objet(["texte": .texte(texte)]))) }
    public func modifierConseil(_ id: Int, fait: Bool) async throws { try await client.envoyer(Demande(.put, "/api/conseils/\(id)", .objet(["fait": .vrai(fait)]))) }
    public func supprimerConseil(_ id: Int) async throws { try await client.envoyer(Demande(.delete, "/api/conseils/\(id)")) }
    public func oublier(_ id: Int) async throws -> [Enseignement] {
        try await remplacer(.enseignements, par: Demande(.delete, "/api/enseignements/\(id)"))
    }

    // MARK: Fiches et quiz

    public func corriger(fiche id: Int, _ texte: String) async throws { try await client.envoyer(Demande(.put, "/api/fiches/\(id)", .objet(["texte": .texte(texte)]))) }
}
