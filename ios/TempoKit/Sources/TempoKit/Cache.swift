import Foundation

/// Dernières réponses reçues, gardées sur l'iPhone pour les relire sans réseau.
public actor Cache {
    private let dossier: URL

    public init(dossier: URL) { self.dossier = dossier }

    /// Un dossier par serveur et par mode : les données inventées de la démo ne se mélangent pas aux vraies.
    public static func dossier(dans racine: URL, adresse: URL, demo: Bool) -> URL {
        racine.appendingPathComponent(empreinte("\(adresse.absoluteString)|\(demo ? "demo" : "reel")"), isDirectory: true)
    }

    /// Nom de fichier stable d'un lancement à l'autre (FNV-1a), sans l'adresse en clair.
    static func empreinte(_ texte: String) -> String {
        String(texte.utf8.reduce(UInt64(14_695_981_039_346_656_037)) { ($0 ^ UInt64($1)) &* 1_099_511_628_211 }, radix: 16)
    }

    private func fichier(_ chemin: String) -> URL { dossier.appendingPathComponent(Self.empreinte(chemin)) }

    public func lire(_ chemin: String) -> (donnees: Data, recuLe: Date)? {
        let f = fichier(chemin)
        guard let donnees = try? Data(contentsOf: f),
              let date = try? FileManager.default.attributesOfItem(atPath: f.path)[.modificationDate] as? Date else { return nil }
        return (donnees, date)
    }

    public func ecrire(_ chemin: String, _ donnees: Data) {
        try? FileManager.default.createDirectory(at: dossier, withIntermediateDirectories: true)
        try? donnees.write(to: fichier(chemin), options: .atomic)
    }

    public func oublier(_ chemin: String) { try? FileManager.default.removeItem(at: fichier(chemin)) }

    /// Lit, change et réécrit d'un trait : deux changements en même temps ne se perdent pas.
    func modifier<T: Codable>(_ chemin: String, depart: T, _ changer: @Sendable (inout T) -> Void) -> T {
        var valeur = lire(chemin).flatMap { try? JSONDecoder().decode(T.self, from: $0.donnees) } ?? depart
        changer(&valeur)
        if let donnees = try? JSONEncoder().encode(valeur) { ecrire(chemin, donnees) }
        return valeur
    }

    public func vider() { try? FileManager.default.removeItem(at: dossier) }
}
