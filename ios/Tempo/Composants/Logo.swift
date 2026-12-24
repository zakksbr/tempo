import SwiftUI

/// Logo de Tempo : rond central en cadran, aiguille jaune (`docs/logo`).
struct Logo: View {
    var taille: CGFloat = 28

    var body: some View {
        Canvas { contexte, dimensions in
            let u = dimensions.width / 100
            func cercle(_ rayon: CGFloat) -> Path {
                Path(ellipseIn: CGRect(x: (50 - rayon) * u, y: (50 - rayon) * u, width: 2 * rayon * u, height: 2 * rayon * u))
            }
            func segment(_ a: CGPoint, _ b: CGPoint) -> Path {
                Path { p in
                    p.move(to: CGPoint(x: a.x * u, y: a.y * u))
                    p.addLine(to: CGPoint(x: b.x * u, y: b.y * u))
                }
            }
            let blanc = GraphicsContext.Shading.color(.white)
            let jaune = GraphicsContext.Shading.color(.jauneLogo)
            contexte.stroke(cercle(43), with: blanc, lineWidth: 7 * u)
            contexte.stroke(cercle(16), with: blanc, lineWidth: 5 * u)
            contexte.stroke(segment(CGPoint(x: 50, y: 7), CGPoint(x: 50, y: 34)), with: blanc, lineWidth: 5 * u)
            contexte.stroke(segment(CGPoint(x: 50, y: 66), CGPoint(x: 50, y: 93)), with: blanc, lineWidth: 5 * u)
            contexte.stroke(segment(CGPoint(x: 50, y: 50), CGPoint(x: 71, y: 29)), with: jaune, style: StrokeStyle(lineWidth: 8 * u, lineCap: .round))
            contexte.fill(cercle(6), with: jaune)
        }
        .frame(width: taille, height: taille)
        .accessibilityHidden(true)
    }
}
