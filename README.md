# Tempo

[![Appli montre](https://github.com/zakksbr/tempo/actions/workflows/watch.yml/badge.svg)](https://github.com/zakksbr/tempo/actions/workflows/watch.yml)

Tempo est une application d'arbitrage football pour montre **Garmin** : chrono continu
sur tout le match, compteur d'arrêts pour le temps additionnel, buts et cartons
(numéro + motif IFAB), exclusions temporaires, et enregistrement des données
physiques de l'arbitre (GPS, cardio, sprints).

Un serveur, une appli web et une appli iPhone servent ensuite à préparer les
matchs, aider à remplir la FMI et analyser les données (y compris avec un LLM).

Projet personnel, à usage individuel pour l'instant.

## Versions

| Version | Partie | Contenu |
| --- | --- | --- |
| V1a | Montre | Chrono, arrêts, temps additionnel, alertes, buts, cartons, remplacements, exclusions, chrono de blessure, timeline, activité « Football » |
| V1b | Montre | Prolongations, tirs au but, mode assistant (chrono et remplacements uniquement), sprints |
| V2 | Serveur + web | Échauffement sur la montre (programme envoyé par le serveur), réception des comptes rendus, timeline (aide FMI), heatmap, statistiques, export, accès LLM (API + MCP) |
| V3 | iPhone | Saisie de l'avant-match et des échauffements, timeline |

## Stack

- **Montre** : Monkey C, SDK Connect IQ (application de type *Watch App*)
- **Serveur** : Node.js, API REST en HTTPS, serveur MCP, base SQLite
- **Web** : React
- **iPhone** : Swift / SwiftUI (Xcode)
- **Hébergement** : serveur maison, Docker, accessible uniquement via Tailscale

## Architecture

La montre fonctionne seule pendant le match. Le téléphone sert ensuite de relais
vers Garmin Connect et vers le serveur, qui centralise les données.
Schéma source : `docs/diagrammes/architecture.uxf`.

```mermaid
flowchart LR
  M["Montre Forerunner 165<br/>appli Connect IQ (Monkey C)<br/>sauvegarde locale"] <-->|Bluetooth| T["iPhone<br/>appli Garmin Connect<br/>+ Tailscale"]
  T -->|"activité Football (FIT)"| GC["Garmin Connect (cloud)"]
  T <-->|"HTTPS via Tailscale<br/>compte rendu JSON / match du jour"| S["Serveur maison (Docker)<br/>Back Node.js : API REST + MCP<br/>Base SQLite<br/>Front React"]
  N["Navigateur<br/>Mac ou iPhone"] -->|"HTTPS via Tailscale"| S
  I["Appli iPhone Tempo<br/>Swift (V3)"] -->|"HTTPS via Tailscale"| S
  L["LLM (Claude…)"] -->|"MCP / API"| S
```

| Méthode et chemin | Appelé par | Rôle |
| --- | --- | --- |
| `GET /api/matchs` | Montre, front, appli iPhone | Liste des matchs, dont le match du jour |
| `POST /api/matchs` | Front, appli iPhone | Enregistrer un match |
| `POST /api/matchs/{id}/compte-rendu` | Montre (via l'iPhone) | Recevoir événements, arrêts, sprints et tracé GPS |
| `GET /api/matchs/{id}/export` | Front, LLM | Exporter un match en JSON ou en Markdown |
| `GET /api/stats` | Front, LLM | Statistiques de la saison |

## Organisation du dépôt

- `docs/diagrammes/` : analyse UML (fichiers UMLet, à ouvrir avec l'extension UMLet de VS Code)
  - `contexteStatique.uxf`, `paquets.uxf`
  - `CU-*.uxf` : un diagramme de cas d'utilisation par paquet
  - `classes.uxf`, `etats-match.uxf`, `architecture.uxf`
- `watch/` : appli montre en Monkey C (V1a), voir `watch/README.md`
- `server/` : back-end Node.js (V2, à venir)
- `web/` : appli React (V2, à venir)
- `ios/` : appli iPhone (V3, à venir)

## Documentation

Le cahier des charges et le détail des diagrammes UML (événements, scénarios,
classes, associations) sont sur Notion, dans la page
« Tempo — appli d'arbitrage Garmin ».

## Intégration continue

À chaque push et pull request, GitHub Actions compile l'appli montre pour la Forerunner 165 et lance ses tests unitaires dans le simulateur Connect IQ (`.github/workflows/watch.yml`). Le badge en haut de cette page indique le résultat du dernier passage.

## Confidentialité

Aucun nom de joueur n'est enregistré, uniquement des numéros. Les clés, certificats,
fichiers `.env`, bases SQLite et fichiers FIT ne sont jamais versionnés
(voir `.gitignore`).
