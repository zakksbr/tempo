import CoreGraphics
import SwiftUI
import TempoKit

extension Color {
    static func allure(_ allure: Physique.Allure) -> Color {
        switch allure {
        case .quinze: return Color(hexa: "#F2D64C")
        case .dixHuit: return Color(hexa: "#FF9F2E")
        case .vingtEtUn: return Color(hexa: "#FF5A4F")
        }
    }
}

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
                // un curseur qui glisse ne lance pas un calcul à chaque pas
                if image != nil { try? await Task.sleep(for: .milliseconds(60)) }
                guard !Task.isCancelled else { return }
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

struct CarteCourses: View {
    let courses: [Physique.Course]
    let terrain: Terrain

    var body: some View {
        VueTerrain(terrain: terrain, description: Nombres.accord(courses.count, "course") + (courses.count > 1 ? " rapides" : " rapide")) { contexte, terrain in
            let trait = terrain.longueur / 115
            for course in courses {
                let points = course.points.map { p -> CGPoint in
                    let place = terrain.place(p)
                    return CGPoint(x: place.x, y: place.y)
                }
                guard points.count > 1 else { continue }
                var trace = Path()
                trace.addLines(points)
                trace.addPath(Self.pointe(points[points.count - 2], points[points.count - 1], taille: trait * 2.8))
                contexte.stroke(trace, with: .color(.allure(course.allure)), style: StrokeStyle(lineWidth: trait, lineCap: .round, lineJoin: .round))
            }
        }
    }

    /// Pointe de flèche au bout d'une course, dans le sens du dernier segment.
    private static func pointe(_ a: CGPoint, _ b: CGPoint, taille: Double) -> Path {
        let sens = atan2(b.y - a.y, b.x - a.x)
        func cote(_ ecart: Double) -> CGPoint { CGPoint(x: b.x - taille * cos(sens + ecart), y: b.y - taille * sin(sens + ecart)) }
        var p = Path()
        p.addLines([cote(0.5), b, cote(-0.5)])
        return p
    }
}

struct CarteEvenements: View {
    let evenements: [Physique.Evenement]
    let terrain: Terrain
    let match: Match

    var body: some View {
        VueTerrain(terrain: terrain, description: "Votre position sur les buts et les cartons : \(lecture)") { contexte, terrain in
            let u = terrain.longueur / 105
            for e in evenements {
                guard let point = e.point else { continue }
                let c = terrain.place(point)
                if e.type == .carton {
                    let rect = CGRect(x: c.x - 1.5 * u, y: c.y - 2.1 * u, width: 3 * u, height: 4.2 * u)
                    contexte.fill(Path(roundedRect: rect, cornerRadius: 0.4 * u), with: .color(.carton(e.couleur ?? .jaune)))
                } else {
                    let rond = Path(ellipseIn: CGRect(x: c.x - 1.8 * u, y: c.y - 1.8 * u, width: 3.6 * u, height: 3.6 * u))
                    contexte.fill(rond, with: .color(.texteEquipe(match.couleur(e.eq ?? 0))))
                    contexte.stroke(rond, with: .color(.white), lineWidth: 0.5 * u)
                }
                contexte.draw(Text("\(e.minute)'").font(.system(size: 4.2 * u, weight: .semibold)).foregroundStyle(.white), at: CGPoint(x: c.x + 2.8 * u, y: c.y), anchor: .leading)
            }
        }
    }

    private var lecture: String {
        evenements.map { "\($0.type == .carton ? "carton \($0.couleur?.nom.lowercased() ?? "")" : "but"), minute \($0.minute)" }.joined(separator: ", ")
    }
}
