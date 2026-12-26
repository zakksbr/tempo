# Tempo

[![Appli montre](https://github.com/zakksbr/tempo/actions/workflows/watch.yml/badge.svg)](https://github.com/zakksbr/tempo/actions/workflows/watch.yml)

Tempo accompagne un arbitre de football avant, pendant et après ses matchs, sur
montre **Garmin**, sur iPhone et sur le web.

- **Avant :** checklist, déroulé à l'heure du coup d'envoi, échauffements et séances d'entraînement.
- **Pendant le match, sur la montre :** chrono continu, temps additionnel, buts, cartons, remplacements, exclusions temporaires, GPS et cardio.
- **Après :** timeline pour remplir la FMI, distances et sprints, débrief avec Claude ou Qwen, notes sur la grille d'observation.
- **Entre les matchs :** cartes de révision, fautes filmées à juger, lois du jeu, quiz et placements.

Projet personnel, à usage individuel pour l'instant. Tous droits réservés, voir
[Droits et contact](#droits-et-contact).

## Versions

Le projet a commencé en novembre 2026, par l'expression du besoin et la rédaction du
cahier des charges. Le développement a suivi en décembre.

| Version | Partie | Contenu |
| --- | --- | --- |
| V1a | Montre | Chrono, arrêts, temps additionnel, alertes, buts, cartons, remplacements, exclusions, chrono de blessure, timeline, activité « Football » |
| V1b | Montre | Prolongations, tirs au but, mode assistant (chrono et remplacements uniquement), sprints |
| V2 | Serveur + web | Accueil, matchs envoyés à la montre, timeline (aide FMI), données physiques, débrief avec Claude ou Qwen, grille JAD, progrès, préparation, formation, séances physiques, export, connecteur Claude (MCP) |
| V3 | iPhone | Mêmes écrans que le web, en appli native utilisable hors ligne, échauffements et séances guidés |
| Prévu | Web + iPhone | Comparaison de deux matchs |

## Stack

- **Montre** : Monkey C, SDK Connect IQ (application de type *Watch App*)
- **Serveur** : Node.js, API REST en HTTPS, base SQLite
- **Connecteur Claude** : serveur MCP local en Node.js, sans dépendance
- **Web** : React
- **iPhone** : Swift / SwiftUI (Xcode)
- **Hébergement** : serveur maison, Docker, accessible uniquement via Tailscale

## Architecture

La montre fonctionne seule pendant le match. L'iPhone sert ensuite de relais vers
Garmin Connect et vers le serveur, qui centralise les données.

```mermaid
flowchart LR
  M["Montre Forerunner 165<br/>appli Connect IQ (Monkey C)<br/>sauvegarde locale"] <-->|Bluetooth| T["iPhone<br/>appli Garmin Connect<br/>+ Tailscale"]
  T -->|"activité Football (FIT)"| GC["Garmin Connect (cloud)"]
  T <-->|"HTTPS via Tailscale<br/>timelines / matchs à venir"| S["Serveur maison (Docker)<br/>Back Node.js : API REST<br/>Base SQLite<br/>Front React<br/>Claude Code, Qwen (Ollama)"]
  N["Navigateur<br/>Mac ou iPhone"] -->|"HTTPS via Tailscale"| S
  I["Appli iPhone Tempo<br/>Swift"] -->|"HTTPS via Tailscale"| S
  D["Mac : appli Claude<br/>+ extension Tempo (MCP)"] -->|"HTTPS via Tailscale"| S
  S <-->|"abonnement Claude"| C["Claude (Anthropic)"]
  Y["YouTube"] -->|"vidéos à juger"| N
```

## Organisation du dépôt

- `watch/` : appli montre, voir [`watch/README.md`](watch/README.md)
- `server/` : API et base de données, voir [`server/README.md`](server/README.md)
- `web/` : site, pour téléphone et ordinateur, voir [`web/README.md`](web/README.md)
- `ios/` : appli iPhone, voir [`ios/README.md`](ios/README.md)
- `mcp/` : connecteur pour l'appli Claude, voir [`mcp/README.md`](mcp/README.md)
- `docs/` : logo et diagrammes UML, voir [`docs/README.md`](docs/README.md)

À chaque push, GitHub Actions compile les applis et lance les tests.

## Confidentialité

Aucun nom de joueur n'est enregistré, uniquement des numéros. Le serveur n'est
joignable que par Tailscale, et ni les clés ni les données ne sont dans le dépôt.

## Droits et contact

Le dépôt est public pour être consulté. Le code ne peut pas être repris, en tout
ou partie, sans autorisation écrite : voir [`LICENSE`](LICENSE).

Arbitres, clubs, districts ou autres structures intéressés par Tempo :
[zakaria_sabri@icloud.com](mailto:zakaria_sabri@icloud.com).
