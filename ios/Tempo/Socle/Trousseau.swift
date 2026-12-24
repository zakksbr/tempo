import Foundation
import Security

/// Jeton de connexion, dans le trousseau de l'iPhone. Il ne part ni dans une sauvegarde ni sur un autre appareil.
enum Trousseau {
    private static var recherche: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: Bundle.main.bundleIdentifier ?? "tempo",
            kSecAttrAccount as String: "jeton",
        ]
    }

    static func lire() -> String? {
        var demande = recherche
        demande[kSecReturnData as String] = true
        demande[kSecMatchLimit as String] = kSecMatchLimitOne
        var resultat: CFTypeRef?
        guard SecItemCopyMatching(demande as CFDictionary, &resultat) == errSecSuccess, let donnees = resultat as? Data else { return nil }
        return String(data: donnees, encoding: .utf8)
    }

    static func ecrire(_ jeton: String) {
        effacer()
        var ajout = recherche
        ajout[kSecValueData as String] = Data(jeton.utf8)
        ajout[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(ajout as CFDictionary, nil)
    }

    static func effacer() {
        SecItemDelete(recherche as CFDictionary)
    }
}
