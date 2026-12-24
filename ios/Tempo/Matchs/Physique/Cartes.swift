import CoreGraphics
import SwiftUI
import TempoKit

/// Terrain vu de dessus. `fond` : calque sous les lignes, `traces` : dessin par-dessus, en mètres.
struct VueTerrain: View {
    let terrain: Terrain
    let description: String
    var fond: CGImage?
    var traces: (inout GraphicsContext, Terrain) -> Void = { _, _ in }

    /// Mètres autour du terrain.
    private static let bord = 3.0

    var body: some View {
        Canvas { contexte, dimensions in
            let echelle = dimensions.width / (terrain.longueur + 2 * Self.bord)
            contexte.scaleBy(x: echelle, y: echelle)
            contexte.translateBy(x: Self.bord, y: Self.bord)
            if let fond { contexte.draw(Image(decorative: fond, scale: 1), in: CGRect(x: 0, y: 0, width: terrain.longueur, height: terrain.largeur)) }
            contexte.stroke(lignes, with: .color(.white.opacity(0.6)), lineWidth: terrain.longueur / 300)
            traces(&contexte, terrain)
        }
        .aspectRatio((terrain.longueur + 2 * Self.bord) / (terrain.largeur + 2 * Self.bord), contentMode: .fit)
        .background(Color(hexa: "#23402A"))
        .clipShape(RoundedRectangle(cornerRadius: 8))
        .accessibilityElement()
        .accessibilityAddTraits(.isImage)
        .accessibilityLabel(description)
    }

    private var lignes: Path {
        let (l, h, s) = (terrain.longueur, terrain.largeur, terrain.surfaces)
        return Path { p in
            p.addRect(CGRect(x: 0, y: 0, width: l, height: h))
            p.move(to: CGPoint(x: l / 2, y: 0))
            p.addLine(to: CGPoint(x: l / 2, y: h))
            p.addEllipse(in: CGRect(x: l / 2 - s.rond, y: h / 2 - s.rond, width: 2 * s.rond, height: 2 * s.rond))
            for (profondeur, largeur) in [(s.profondeur, s.largeur), (s.but, s.largeurBut)] where profondeur > 0 {
                p.addRect(CGRect(x: 0, y: (h - largeur) / 2, width: profondeur, height: largeur))
                p.addRect(CGRect(x: l - profondeur, y: (h - largeur) / 2, width: profondeur, height: largeur))
            }
        }
    }
}

struct CarteChaleur: View {
    let positions: [[Double]]
    let terrain: Terrain
    @State private var image: CGImage?

    private struct Calcul: Hashable {
        let nombre: Int
        let premiere: [Double]?
        let terrain: Terrain
    }

    var body: some View {
        VueTerrain(terrain: terrain, description: "Carte de chaleur de vos positions", fond: image)
            .task(id: Calcul(nombre: positions.count, premiere: positions.first, terrain: terrain)) {
                let (positions, terrain) = (positions, terrain)
                let carte = await Task.detached(priority: .userInitiated) { CarteDeChaleur(positions: positions, terrain: terrain) }.value
                if !Task.isCancelled { image = carte.image }
            }
    }
}

extension CarteDeChaleur {
    var image: CGImage? {
        guard let source = CGDataProvider(data: Data(pixels) as CFData), let espace = CGColorSpace(name: CGColorSpace.sRGB) else { return nil }
        return CGImage(width: largeur, height: hauteur, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: largeur * 4, space: espace,
                       bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.last.rawValue), provider: source, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
    }
}
