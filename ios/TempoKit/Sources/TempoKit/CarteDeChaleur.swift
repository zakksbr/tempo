import Foundation

/// Carte de chaleur : secondes passées à chaque endroit, lissées, puis colorées.
/// Même calcul que `web/src/heatmap.js`.
public struct CarteDeChaleur: Sendable {
    public let largeur: Int
    public let hauteur: Int
    /// Rouge, vert, bleu, opacité (non prémultipliés), ligne par ligne.
    public let pixels: [UInt8]

    private static let marge = 12.0 // mètres autour du terrain, pour ne pas couper le lissage
    private static let lissage = 3.6 // mètres
    private static let couleurs: [(niveau: Float, rvb: [Float])] = [
        (0, [40, 90, 60]), (0.18, [70, 150, 80]), (0.38, [200, 200, 60]), (0.6, [245, 160, 30]), (0.82, [230, 80, 40]), (1, [190, 30, 30]),
    ]
    private static let opacites: [(niveau: Float, rvb: [Float])] = [(0, [0]), (0.06, [0]), (0.25, [190]), (1, [242])]

    private static func interpoler(_ table: [(niveau: Float, rvb: [Float])], _ niveau: Float) -> [UInt8] {
        let i = max(1, table.firstIndex { $0.niveau >= niveau } ?? table.count - 1)
        let (a, b) = (table[i - 1], table[i])
        let part = (niveau - a.niveau) / (b.niveau - a.niveau)
        return zip(a.rvb, b.rvb).map { UInt8(min(255, max(0, ($0 + ($1 - $0) * part).rounded()))) }
    }

    /// Flou gaussien dans un sens. `pas` : écart entre deux cases voisines, `suite` : entre deux rangées.
    private static func flouter(_ grille: [Float], longueur: Int, rangees: Int, pas: Int, suite: Int, noyau: [Float]) -> [Float] {
        let rayon = (noyau.count - 1) / 2
        var sortie = [Float](repeating: 0, count: grille.count)
        grille.withUnsafeBufferPointer { entree in
            sortie.withUnsafeMutableBufferPointer { s in
                noyau.withUnsafeBufferPointer { n in
                    for rangee in 0..<rangees {
                        for i in 0..<longueur {
                            let v = entree[rangee * suite + i * pas]
                            if v == 0 { continue }
                            for c in max(0, i - rayon)...min(longueur - 1, i + rayon) { s[rangee * suite + c * pas] += v * n[c - i + rayon] }
                        }
                    }
                }
            }
        }
        return sortie
    }

    /// `positions` : est, nord, secondes, période.
    public init(positions: [[Double]], terrain: Terrain, pixelsParMetre p: Double = 2) {
        let l = Int(((terrain.longueur + 2 * Self.marge) * p).rounded())
        let h = Int(((terrain.largeur + 2 * Self.marge) * p).rounded())
        var grille = [Float](repeating: 0, count: l * h)
        for position in positions where position.count >= 3 {
            let place = terrain.place(Point(position[0], position[1]))
            let (x, y) = (Int(((place.x + Self.marge) * p).rounded(.down)), Int(((place.y + Self.marge) * p).rounded(.down)))
            if (0..<l).contains(x), (0..<h).contains(y) { grille[y * l + x] += Float(position[2]) }
        }
        let ecart = Self.lissage * p
        let rayon = Int((ecart * 3).rounded(.up))
        let noyau = (-rayon...rayon).map { Float(exp(-0.5 * pow(Double($0) / ecart, 2))) }
        let lignes = Self.flouter(grille, longueur: l, rangees: h, pas: 1, suite: l, noyau: noyau)
        let lissee = Self.flouter(lignes, longueur: h, rangees: l, pas: l, suite: 1, noyau: noyau)
        // le maximum isolé d'un arrêt prolongé n'écrase pas le reste
        let plafond = lissee.sorted()[min(lissee.count - 1, Int(Double(lissee.count) * 0.997))]
        let maximum = plafond > 0 ? plafond : 1

        largeur = Int((terrain.longueur * p).rounded())
        hauteur = Int((terrain.largeur * p).rounded())
        // une couleur par niveau, calculée une fois
        let finesse = 1000
        let teintes = (0...finesse).map { n -> [UInt8] in
            let niveau = Float(n) / Float(finesse)
            return Self.interpoler(Self.couleurs, niveau) + Self.interpoler(Self.opacites, niveau)
        }
        var image = [UInt8]()
        image.reserveCapacity(largeur * hauteur * 4)
        let bord = Int(Self.marge * p)
        for y in 0..<hauteur {
            for x in 0..<largeur {
                let niveau = min(1, lissee[(y + bord) * l + x + bord] / maximum)
                image.append(contentsOf: teintes[Int((niveau * Float(finesse)).rounded())])
            }
        }
        pixels = image
    }
}
