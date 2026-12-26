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

La montre fonctionne seule pendant le match. Le téléphone sert ensuite de relais
vers Garmin Connect et vers le serveur, qui centralise les données.
Schéma source : `docs/diagrammes/architecture.uxf`.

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

| Méthode et chemin | Appelé par | Rôle |
| --- | --- | --- |
| `GET /api/compte`, `POST /api/compte` | Dashboard, appli iPhone | État de l'accès (installé, connecté, démo), création au premier lancement |
| `POST /api/connexion`, `DELETE /api/connexion` | Dashboard, appli iPhone | Se connecter (mot de passe ou `demo`), se déconnecter |
| `GET /api/accueil` | Dashboard, appli iPhone | Prochain match, fiche d'arbitre du moment et échéances à venir |
| `POST /api/echeances`, `PUT /api/echeances/{id}`, `DELETE /api/echeances/{id}` | Dashboard | Examens, cours et dates limites de la saison |
| `GET /api/matchs` | Dashboard | Liste des matchs (à venir, terminés avec score) |
| `GET /api/matchs/{id}` | Dashboard | Fiche du match, timeline et données si la montre les a envoyées |
| `POST /api/matchs`, `PUT /api/matchs/{id}`, `DELETE /api/matchs/{id}` | Dashboard | Créer, modifier, supprimer un match |
| `PUT /api/matchs/{id}/bilan` | Dashboard | Notes d'après-match et ressenti |
| `POST /api/matchs/{id}/valider` | Dashboard | Débrief validé : les notes proposées deviennent celles de l'arbitre |
| `PUT /api/matchs/{id}/notes/{critere}` | Dashboard | Note d'un critère de la grille JAD : niveau, raison, auteur |
| `GET /api/debriefs` | Dashboard | Débriefs, notes, niveau actuel de chaque critère et conseils |
| `POST /api/conseils`, `PUT /api/conseils/{id}`, `DELETE /api/conseils/{id}` | Dashboard | Conseils, exercices et constats hors match d'un thème |
| `POST /api/matchs/{id}/evenements`, `DELETE /api/matchs/{id}/evenements` | Dashboard | Ajouter un événement oublié, revenir à la timeline d'origine |
| `PUT /api/matchs/{id}/evenements/{n}`, `DELETE /api/matchs/{id}/evenements/{n}` | Dashboard | Corriger ou supprimer un événement de la timeline |
| `GET /api/matchs/{id}/physique` | Dashboard | Distance, courses, cardio et positions, calculés depuis le fichier Garmin |
| `PUT /api/matchs/{id}/trace`, `DELETE /api/matchs/{id}/trace` | Dashboard | Ajouter ou retirer le fichier Garmin (.tcx ou .gpx) |
| `PUT /api/matchs/{id}/trace/reglages` | Dashboard | Corriger les heures de jeu et la position du terrain |
| `GET /api/matchs/{id}/rapports`, `POST /api/matchs/{id}/rapports` | Dashboard | Rapports d'après-match, confiés à Claude ou à Qwen |
| `PUT /api/rapports/{n}`, `POST /api/rapports/{n}/relancer`, `DELETE /api/rapports/{n}` | Dashboard | Rapport retouché, relancé ou effacé |
| `POST /api/exemples` | Reprise de débriefs | Exemple donné au modèle : mots d'origine et texte validé |
| `POST /api/matchs/{id}/ajouts` | Connecteur Claude | Ajout aux notes à chaud |
| `GET /api/enseignements`, `POST /api/enseignements`, `DELETE /api/enseignements/{id}` | Connecteur Claude, dashboard | Conclusions retenues avec Claude |
| `GET /api/claude/{sujet}`, `POST /api/claude/{sujet}` | Dashboard | Débrief d'un match (`match-{id}`) ou point sur la `saison`, confié à Claude ou à Qwen |
| `POST /api/matchs/{id}/debrief` | Reprise de débriefs | Débrief écrit ailleurs, à valider |
| `PUT /api/claude/echanges/{n}/a-garder/{k}`, `DELETE /api/claude/echanges/{n}` | Dashboard | Garder ou écarter un exercice ou une conclusion, effacer un échange |
| `GET /api/fiches`, `GET /api/fiches/{id}/schema`, `PUT /api/fiches/{id}` | Dashboard | Avant-match, fautes, séances physiques, placements, phrases et lois du jeu, avec leur schéma |
| `POST /api/fiches` | Reprise de fiches | Fiche ajoutée ou mise à jour, sauf si l'arbitre l'a corrigée |
| `GET /api/quiz`, `POST /api/quiz/{id}/reponses` | Dashboard | Questions et fautes à juger, écrites ou en vidéo (YouTube), dernière réponse donnée |
| `POST /api/quiz` | Reprise de questions | Question ajoutée ou mise à jour, ses réponses sont gardées |
| `GET /api/matchs/{id}/preparation`, `PUT /api/matchs/{id}/preparation` | Dashboard | Checklist d'avant-match, propre à chaque match |
| `GET /api/progres` | Dashboard | Critères à travailler au prochain match, avec la raison et les exercices notés |
| `GET /api/matchs/{id}/export` | Dashboard, LLM | Compte rendu en Markdown (`?format=json` pour le JSON brut) |
| `GET /api/sauvegardes`, `GET /api/sauvegardes/derniere` | Dashboard | Copies de la base : date, nombre, téléchargement de la dernière |
| `GET /api/montre` | Dashboard | État de la montre : dernière synchronisation, timelines reçues |
| `GET /api/montre/matchs` | Montre (via l'iPhone) | Matchs à venir, format compact |
| `POST /api/montre/comptes-rendus` | Montre (via l'iPhone) | Compte rendu d'un match terminé (timeline, arrêts, sprints) |

## Serveur et dashboard

Le serveur (Node.js 22, base SQLite intégrée à Node, Express) sert l'API et le dashboard React compilé, à la même adresse. Il est livré en image Docker (`Dockerfile`, `docker-compose.yml`) et n'est accessible qu'en HTTPS via Tailscale.

Chaque équipe a un nom complet, affiché dans le dashboard et l'export, et une abréviation choisie (6 caractères au plus), la seule envoyée à la montre.

Accueil : une fiche d'arbitre, renouvelée toutes les dix minutes, puis le prochain match et les échéances de la saison dans une même liste, avec les jours restants (`server/src/accueil.js`).

Accès : un seul compte, protégé par un mot de passe dont seule l'empreinte (scrypt) est gardée. Cinq essais ratés bloquent la connexion une minute, puis deux fois plus à chaque nouvelle série, jusqu'à une heure. La connexion passe par un cookie dans le navigateur, par un jeton dans l'appli iPhone et le connecteur Claude (`server/src/acces.js`). La montre n'a pas d'écran de connexion : ses deux adresses restent ouvertes, derrière Tailscale. Mot de passe oublié : `node src/oublier.js` dans le serveur efface le compte, pas les matchs.

Sauvegarde : le serveur copie toute la base une fois par jour et garde les quatorze dernières copies, à côté de la base (`server/src/sauvegarde.js`). La dernière se télécharge dans les réglages, pour en garder une ailleurs que sur le serveur.

Mode démo : l'écran de connexion ouvre aussi une saison inventée, sans mot de passe. Elle vit en mémoire, séparée de la base de l'arbitre, et ne fait appel ni à Claude ni à Qwen (`server/src/demo.js`).

Débrief : l'arbitre écrit ses notes à chaud, Claude ou Qwen, au choix, en tire l'essentiel du match, remplit la grille et propose une chose à travailler (`server/src/discussions.js`). L'arbitre corrige, puis valide d'un appui ; jusque-là, les notes restent marquées comme proposées. Il peut revenir sur un débrief validé, avec l'un ou l'autre : la note en place ne change qu'une fois le changement validé. Le serveur appelle Claude Code avec le jeton d'un abonnement (`CLAUDE_CODE_OAUTH_TOKEN`), jamais avec une clé API : rien n'est facturé à l'usage. Claude n'a que des outils de lecture sur Tempo. Les matchs lus pour répondre lui sont transmis, sans aucun nom de joueur.

Grille JAD : chaque match se note sur les 20 critères du rapport d'observation des jeunes arbitres, de MS (manquement significatif) à PF (point fort). Une note proposée ne remplace jamais celle de l'arbitre, et celle de l'observateur ne se modifie pas dans le dashboard (`server/src/regles.js`).

Préparer : l'avant-match d'un côté (points à travailler, checklist, déroulé à l'heure du coup d'envoi), les échauffements et les séances d'entraînement de l'autre. Sur l'iPhone, une séance se suit pas à pas : le programme est lu dans le tableau de la fiche (`ios/TempoKit/Sources/TempoKit/Programme.swift`).

Formation : des actions filmées à juger, avec le bilan des fautes manquées, sifflées à tort et des sanctions à revoir (`web/src/quiz.js`), puis les lois du jeu et leur recherche, le quiz, les placements et les phrases prêtes (`server/src/fiches.js`, `web/src/fiches.js`). Ces textes sont dans la base, pas dans le dépôt.

Progrès : le serveur choisit sans modèle les trois critères à travailler au prochain match, d'après les dernières notes de la grille (`server/src/tendances.js`).

Développement : `npm run dev` dans `server/` (API) et dans `web/` (dashboard, appels `/api` renvoyés vers le serveur) ; `npm test` dans `server/` pour les tests de l'API.

Qwen, modèle local servi par Ollama, apprend du travail de Claude et des corrections de l'arbitre : il retient chaque débrief validé, avec les notes à chaud, les corrections demandées, la grille, le dernier texte et l'exercice (`server/src/memoire.js`). Il écrit à la place de Claude quand l'arbitre le choisit, ou quand Claude n'est pas disponible (`server/src/relais.js`). Il n'est pas réentraîné : à chaque demande, il relit les débriefs validés les plus proches et les conclusions gardées. Les nombres d'un rapport absents des notes sont signalés.

Connecteur Claude : `mcp/` tourne aussi sur l'ordinateur, dans l'appli Claude, et passe par Tailscale. Claude lit la saison, un match ou un thème, et ajoute aux notes à chaud, à la grille ou aux exercices ce que l'arbitre a accepté dans la discussion. Il ne supprime rien et ne touche ni aux scores, ni aux timelines, ni aux notes d'un observateur. Les matchs lus pour répondre à une question sont transmis à Claude. `node mcp/assembler.js` crée l'extension à installer.

## Organisation du dépôt

- `docs/logo/` : logo de Tempo (SVG, PNG, icône iPhone pour la V3)
- `docs/diagrammes/` : analyse UML (fichiers UMLet, à ouvrir avec l'extension UMLet de VS Code)
  - `contexteStatique.uxf`, `paquets.uxf`
  - `CU-*.uxf` : un diagramme de cas d'utilisation par paquet
  - `classes.uxf` (le match), `classes-suivi.uxf` (débriefs, grille, formation), `etats-match.uxf`, `architecture.uxf`
- `watch/` : appli montre en Monkey C, voir `watch/README.md`
- `server/` : API Node.js et base SQLite (V2)
- `web/` : dashboard React, téléphone et ordinateur (V2)
- `mcp/` : connecteur Claude, extension de l'appli Claude pour ordinateur (V2)
- `Dockerfile`, `docker-compose.yml` : image du serveur avec le dashboard compilé
- `ios/` : appli iPhone en SwiftUI, voir `ios/README.md` (V3)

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
