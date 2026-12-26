# Tempo, iPhone

[![Appli iPhone](https://github.com/zakksbr/tempo/actions/workflows/ios.yml/badge.svg)](https://github.com/zakksbr/tempo/actions/workflows/ios.yml)

Version native de Tempo, en Swift et SwiftUI, pour iOS 17 et suivants. Mêmes écrans, mêmes données et même serveur que l'appli web, sans dépendance externe.

## Organisation

- `TempoKit/` : paquet Swift local, sur Foundation seul. Il se compile et se teste aussi sous Linux.
  - `Client.swift`, `Compte.swift`, `Api.swift` : demandes au serveur
  - `Cache.swift`, `EnvoisEnAttente.swift`, `Enregistrement.swift` : dernières réponses reçues, gestes et notes gardés sans réseau
  - `Match.swift`, `Timeline.swift`, `Physique.swift`, `CarteDeChaleur.swift` : matchs et données du terrain
  - `Fiches.swift`, `TexteFiche.swift`, `Programme.swift`, `Quiz.swift`, `PagesWeb.swift` : préparation, séances guidées et formation
  - `Echanges.swift`, `Suivi.swift` : débriefs, rapports, grille JAD et progrès
- `Tempo/` : les écrans, un dossier par onglet, plus `Socle/` (session, données partagées, style) et `Composants/`
- `Config/Info.plist` : réglages que le projet Xcode ne sait pas générer

## Fonctionnement

L'adresse du serveur se tape à la première ouverture et reste sur l'iPhone. Le jeton de connexion est dans le trousseau. Un code 401 ramène à l'écran de connexion.

Sans réseau, l'appli montre les dernières données reçues, avec leur date. La checklist d'avant-match, les réponses du quiz et des cartes et les notes à chaud s'enregistrent sur l'iPhone et partent dès que le serveur répond. Les autres modifications demandent le réseau.

Les questions filmées passent par le lecteur YouTube dans une vue web, identifiée par l'adresse `https://` suivie de l'identifiant de l'appli, comme YouTube le demande.

## Tests

`swift test` dans `TempoKit/`. Avec `TEMPO_ESSAI=http://localhost:3000`, les tests parlent aussi à un serveur Tempo lancé sur la machine, sur sa saison de démonstration. À chaque push, `.github/workflows/ios.yml` lance les deux et compile l'appli pour le simulateur.
