import SwiftUI
import TempoKit

/// Ce qui s'affiche date de la dernière fois que le serveur a répondu, ou n'a pas pu être lu.
struct Fraicheur<T: Decodable & Sendable>: View {
    let donnee: Donnee<T>

    var body: some View {
        if let erreur = donnee.erreur {
            Avis(horsLigne: donnee.horsLigne, recuLe: donnee.valeur == nil ? nil : donnee.recuLe, erreur: erreur)
        }
    }
}

struct Avis: View {
    let horsLigne: Bool
    /// Date de ce qui est affiché, nil s'il n'y a rien.
    let recuLe: Date?
    let erreur: String

    private var phrase: String {
        guard let recuLe else { return erreur.enPhrase }
        let date = Horodatage.court(recuLe)
        return horsLigne ? "Hors ligne, données du \(date)." : "\(erreur.enPhrase) Données du \(date)."
    }

    var body: some View {
        Label(phrase, systemImage: horsLigne ? "wifi.slash" : "exclamationmark.triangle")
            .font(.subheadline)
            .foregroundStyle(Color.jauneTempo)
            .ligne(separateur: false)
    }
}

/// Échec d'une action, sous ce qui l'a provoquée.
struct Erreur: View {
    let message: String?

    var body: some View {
        if let message {
            Text(message.enPhrase)
                .font(.subheadline)
                .foregroundStyle(Color.rougeTempo)
                .ligne(separateur: false)
        }
    }
}

/// Première lecture : rien à montrer encore.
struct Attente: View {
    var body: some View {
        ProgressView()
            .frame(maxWidth: .infinity)
            .padding(.vertical, 40)
            .ligne(separateur: false)
    }
}

/// Rien dans cette partie.
struct Vide: View {
    let texte: String

    var body: some View {
        Text(texte)
            .foregroundStyle(Color.gris)
            .ligne(separateur: false)
    }
}

extension String {
    /// « date incorrecte » -> « Date incorrecte. »
    var enPhrase: String {
        guard let premiere = first else { return self }
        return premiere.uppercased() + dropFirst() + (hasSuffix(".") ? "" : ".")
    }
}
