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
| `GET /api/matchs` | Dashboard | Liste des matchs (à venir, terminés avec score) |
| `GET /api/matchs/{id}` | Dashboard | Fiche du match, timeline et données si la montre les a envoyées |
| `POST /api/matchs`, `PUT /api/matchs/{id}`, `DELETE /api/matchs/{id}` | Dashboard | Créer, modifier, supprimer un match |
| `GET /api/matchs/{id}/export` | Dashboard, LLM | Compte rendu en Markdown (`?format=json` pour le JSON brut) |
| `GET /api/montre` | Dashboard | État de la montre : dernière synchronisation, timelines reçues |
| `GET /api/montre/matchs` | Montre (via l'iPhone) | Matchs à venir, format compact |
| `POST /api/montre/comptes-rendus` | Montre (via l'iPhone) | Compte rendu d'un match terminé (timeline, arrêts, sprints) |

## Serveur et dashboard

Le serveur (Node.js 22, base SQLite intégrée à Node, Express) sert l'API et le dashboard React compilé, à la même adresse.

**Sur le Mac, pour développer :**

```bash
cd server && npm install && npm run dev      # API sur http://localhost:3000
cd web && npm install && npm run dev         # dashboard sur http://localhost:5173 (appels /api renvoyés vers le serveur)
cd server && npm test                        # tests de l'API
```

**Sur le serveur maison** (Debian, x86_64, dossier `/srv/apps/tempo`, image construite sur place) :

```bash
cd /srv/apps && git clone git@github.com:zakksbr/tempo.git && cd tempo
docker compose up -d --build                                   # base dans ./data, port 3000 sur la machine seulement
sudo tailscale serve --bg --https=8445 http://127.0.0.1:3000   # https://serveur-zak.taild2afb7.ts.net:8445
```

Mise à jour : `cd /srv/apps/tempo && git pull && docker compose up -d --build`.

Sauvegarde : avant la ligne `restic ... backup /srv/apps` de `/usr/local/bin/sauvegarde.sh`, ajouter une copie cohérente de la base :

```bash
docker compose -f /srv/apps/tempo/docker-compose.yml exec -T tempo node src/sauvegarde.js
```

La copie est écrite dans `/srv/apps/tempo/data/sauvegarde/tempo.db`, puis sauvegardée par restic avec le reste de `/srv/apps`.

Le dashboard s'ouvre à `https://serveur-zak.taild2afb7.ts.net:8445` sur le Mac et l'iPhone, Tailscale actif. Sur l'iPhone, Partager puis « Sur l'écran d'accueil » l'installe comme une appli. La montre utilise la même adresse (réglage `serveur` de `watch/resources/settings/properties.xml`).

## Organisation du dépôt

- `docs/logo/` : logo de Tempo (SVG, PNG, icône iPhone pour la V3)
- `docs/diagrammes/` : analyse UML (fichiers UMLet, à ouvrir avec l'extension UMLet de VS Code)
  - `contexteStatique.uxf`, `paquets.uxf`
  - `CU-*.uxf` : un diagramme de cas d'utilisation par paquet
  - `classes.uxf`, `etats-match.uxf`, `architecture.uxf`
- `watch/` : appli montre en Monkey C, voir `watch/README.md`
- `server/` : API Node.js et base SQLite (V2)
- `web/` : dashboard React, téléphone et ordinateur (V2)
- `Dockerfile`, `docker-compose.yml` : image du serveur avec le dashboard compilé
- `ios/` : appli iPhone (V3, à venir)

## Documentation

Le cahier des charges et le détail des diagrammes UML (événements, scénarios,
classes, associations) sont sur Notion, dans la page
« Tempo — appli d'arbitrage Garmin ».

## Intégration continue

À chaque push et pull request, GitHub Actions compile l'appli montre pour la Forerunner 165 et lance ses tests unitaires dans le simulateur Connect IQ (`.github/workflows/watch.yml`), lance les tests de l'API et compile le dashboard (`.github/workflows/serveur-web.yml`). Le badge en haut de cette page indique le résultat du dernier passage.

## Confidentialité

Aucun nom de joueur n'est enregistré, uniquement des numéros. Les clés, certificats,
fichiers `.env`, bases SQLite et fichiers FIT ne sont jamais versionnés
(voir `.gitignore`).
