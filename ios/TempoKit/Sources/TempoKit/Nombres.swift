import Foundation

public enum Nombres {
    /// « 9,84 » : virgule française, nombre fixe de décimales.
    public static func decimal(_ n: Double, _ decimales: Int) -> String {
        String(format: "%.\(decimales)f", n).replacingOccurrences(of: ".", with: ",")
    }

    /// « 24,6 » ou « 24 » : sans décimale inutile.
    public static func court(_ n: Double) -> String {
        n == n.rounded() ? String(Int(n)) : decimal(n, 1)
    }

    public static func kilometres(_ metres: Double) -> String { decimal(metres / 1000, 2) }

    /// « 38,50 € »
    public static func euros(_ n: Double) -> String { "\(decimal(n, 2))\u{00a0}€" }

    /// « 1 question », « 10 questions »
    public static func accord(_ n: Int, _ mot: String) -> String { "\(n) \(mot)\(n > 1 ? "s" : "")" }
}
