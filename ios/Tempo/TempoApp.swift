import SwiftUI
import TempoKit

@main
struct TempoApp: App {
    @State private var session = Session()

    var body: some Scene {
        WindowGroup {
            Racine()
                .environment(session)
                .tint(Color.orangeTempo)
                .preferredColorScheme(.dark)
        }
    }
}

/// L'écran de connexion tant que le serveur ne reconnaît personne, Tempo ensuite.
struct Racine: View {
    @Environment(Session.self) private var session

    var body: some View {
        if let tempo = session.tempo {
            Onglets()
                .environment(tempo)
                .id(ObjectIdentifier(tempo))
        } else {
            Connexion()
        }
    }
}

struct Onglets: View {
    @Environment(Tempo.self) private var tempo

    var body: some View {
        @Bindable var tempo = tempo
        TabView(selection: $tempo.onglet) {
            PageAccueil()
                .tabItem { Label("Accueil", systemImage: "house") }
                .tag(Onglet.accueil)
            ListeMatchs()
                .tabItem { Label("Matchs", systemImage: "sportscourt") }
                .tag(Onglet.matchs)
            Preparer()
                .tabItem { Label("Préparer", systemImage: "checklist") }
                .tag(Onglet.preparer)
            Formation()
                .tabItem { Label("Formation", systemImage: "book") }
                .tag(Onglet.formation)
            PageProgres()
                .tabItem { Label("Progrès", systemImage: "chart.line.uptrend.xyaxis") }
                .tag(Onglet.progres)
        }
        .task { await tempo.api.preparerHorsLigne() }
    }
}
