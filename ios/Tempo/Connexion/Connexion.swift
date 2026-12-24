import SwiftUI
import TempoKit

/// Connexion de l'arbitre, ou création de son accès au premier lancement du serveur.
/// La démonstration s'ouvre sans mot de passe.
struct Connexion: View {
    @Environment(Session.self) private var session
    @State private var compte: Compte?
    @State private var saisieAdresse = ""
    @State private var nom = ""
    @State private var motDePasse = ""
    @State private var enCours = false
    @State private var erreur: String?
    @FocusState private var champ: Champ?

    private enum Champ { case adresse, nom, motDePasse }

    private var creation: Bool { compte?.installe == false }
    private var entree: Entree { creation ? .creation(nom: nom, motDePasse: motDePasse) : .motDePasse(motDePasse) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                HStack(spacing: 16) {
                    Logo(taille: 72)
                    Text("Tempo").font(.largeTitle.bold())
                }
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
                .padding(.top, 60)

                if let avis = session.avis { Text(avis).foregroundStyle(Color.jauneTempo) }
                if session.adresse == nil { choixDuServeur } else { acces }
            }
            .frame(maxWidth: 420, alignment: .leading)
            .padding(.horizontal, 20)
            .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(Color.fond)
        .task(id: session.adresse) { await lireLeCompte() }
    }

    // MARK: Serveur

    @ViewBuilder private var choixDuServeur: some View {
        Cadre(nom: "Adresse du serveur") {
            TextField("Adresse du serveur", text: $saisieAdresse, prompt: Text("tempo.exemple.fr").foregroundStyle(Color.gris))
                .textContentType(.URL)
                .keyboardType(.URL)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.continue)
                .focused($champ, equals: .adresse)
                .onSubmit(choisir)
        }
        message
        bouton("Continuer", possible: !saisieAdresse.trimmingCharacters(in: .whitespaces).isEmpty, action: choisir)
        Text("Tailscale doit être actif sur l'iPhone.").font(.subheadline).foregroundStyle(Color.gris)
    }

    private func choisir() { lancer { compte = try await session.choisir(saisieAdresse) } }

    /// Serveur déjà choisi à un lancement précédent : reste à savoir si l'accès existe.
    private func lireLeCompte() async {
        guard let adresse = session.adresse, compte == nil else { return }
        do {
            compte = try await session.choisir(adresse.absoluteString)
            erreur = nil
        } catch where !error.estAnnulation {
            erreur = error.phrase
        } catch {}
    }

    // MARK: Accès

    @ViewBuilder private var acces: some View {
        if compte == nil {
            message
            if erreur == nil {
                ProgressView().frame(maxWidth: .infinity)
            } else {
                bouton("Réessayer", possible: true) { lancer { if let url = session.adresse { compte = try await session.choisir(url.absoluteString) } } }
            }
        } else {
            if creation {
                Cadre(nom: "Prénom") {
                    TextField("Prénom", text: $nom)
                        .textContentType(.givenName)
                        .submitLabel(.next)
                        .focused($champ, equals: .nom)
                        .onSubmit { champ = .motDePasse }
                }
            }
            Cadre(nom: creation ? "Mot de passe (\(Entree.longueurMinimale) caractères au moins)" : "Mot de passe") {
                SecureField("Mot de passe", text: $motDePasse)
                    .textContentType(creation ? .newPassword : .password)
                    .submitLabel(.go)
                    .focused($champ, equals: .motDePasse)
                    .onSubmit(entrer)
            }
            message
            bouton(creation ? "Créer mon accès" : "Se connecter", possible: entree.estComplete, action: entrer)
            Button("Voir une démonstration") { lancer { try await session.entrer(.demo) } }.disabled(enCours)
        }
        Button("Changer de serveur") {
            (compte, erreur, motDePasse) = (nil, nil, "")
            session.changerDeServeur()
        }
        .disabled(enCours)
        .padding(.bottom, 30)
    }

    private func entrer() {
        guard entree.estComplete else { return }
        lancer { try await session.entrer(entree) }
    }

    // MARK: Commun

    @ViewBuilder private var message: some View {
        if let erreur { Text(erreur.enPhrase).foregroundStyle(Color.rougeTempo) }
    }

    private func bouton(_ nom: String, possible: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            if enCours { ProgressView().tint(Color.black) } else { Text(nom) }
        }
        .boutonPrincipal()
        .disabled(!possible || enCours)
    }

    private func lancer(_ action: @escaping @MainActor () async throws -> Void) {
        guard !enCours else { return }
        (enCours, erreur) = (true, nil)
        champ = nil
        Task {
            do { try await action() } catch { erreur = error.phrase }
            enCours = false
        }
    }
}

/// Champ de saisie avec son nom au-dessus.
private struct Cadre<Champ: View>: View {
    let nom: String
    @ViewBuilder let champ: Champ

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(nom).font(.subheadline).foregroundStyle(Color.gris).accessibilityHidden(true)
            champ
                .padding(.horizontal, 14)
                .frame(minHeight: 50)
                .background(Color.fondClair, in: RoundedRectangle(cornerRadius: 10))
        }
    }
}
