# Tempo, serveur

[![Serveur et dashboard](https://github.com/zakksbr/tempo/actions/workflows/serveur-web.yml/badge.svg)](https://github.com/zakksbr/tempo/actions/workflows/serveur-web.yml)

API de Tempo, en Node.js 22 et Express, sur une base SQLite. Il garde les matchs, reçoit les timelines de la montre, calcule les données physiques et fait écrire les débriefs. Il sert aussi le site, à la même adresse, et n'est joignable que par Tailscale.

## Organisation

- `src/index.js`, `app.js`, `base.js` : démarrage, routes et tables
- `src/acces.js`, `sauvegarde.js`, `demo.js` : compte, copies de la base, démonstration
- `src/timeline.js`, `evenements.js` : déroulé des matchs et ses corrections
- `src/gps.js`, `physique.js` : lecture du fichier Garmin, distances, courses et positions
- `src/debriefs.js`, `regles.js`, `tendances.js`, `progres.js` : grille JAD et critères à travailler
- `src/discussions.js`, `rapports.js`, `agent.js`, `redacteur.js`, `relais.js`, `memoire.js` : textes confiés à Claude ou à Qwen
- `src/accueil.js`, `fiches.js`, `quiz.js` : accueil, fiches, questions, fautes à juger et cartes de révision

## Fonctionnement

**Accès.** Un seul compte, dont seule l'empreinte du mot de passe (scrypt) est gardée. Cinq essais ratés bloquent la connexion une minute, puis deux fois plus à chaque nouvelle série. La montre n'a pas d'écran de connexion : ses deux adresses restent ouvertes, derrière Tailscale.

**Sauvegarde.** Une copie de la base par jour, les quatorze dernières sont gardées.

**Démonstration.** Une saison inventée, en mémoire, séparée de la base de l'arbitre. Elle n'appelle ni Claude ni Qwen.

**Débriefs.** L'arbitre écrit ses notes à chaud, Claude ou Qwen en tire l'essentiel et propose des notes sur les 20 critères de la grille JAD. Rien ne compte avant sa validation, et la note d'un observateur ne se modifie pas.

**Claude** passe par Claude Code et un abonnement, sans clé API, avec un accès à Tempo en lecture seule. Les matchs lus lui sont transmis, sans nom de joueur.

**Qwen** tourne sur le serveur, avec Ollama. Il remplace Claude au besoin, et relit les débriefs déjà validés les plus proches avant d'écrire.

**Contenus.** Les fiches et les questions sont dans la base, pas dans le dépôt. Une fiche corrigée par l'arbitre n'est jamais remplacée.

## Tests

`npm test`. Lancés à chaque push avec `.github/workflows/serveur-web.yml`.

## API

« Dashboard » désigne le site et l'appli iPhone. Le détail de chaque route est en tête de son fichier, dans `src/`.

| Méthode et chemin | Appelé par | Rôle |
| --- | --- | --- |
| `GET /api/compte`, `POST /api/compte` | Dashboard | État de l'accès (installé, connecté, démo), création au premier lancement |
| `POST /api/connexion`, `DELETE /api/connexion` | Dashboard | Se connecter (mot de passe ou `demo`), se déconnecter |
| `GET /api/accueil` | Dashboard | Prochain match, fiche d'arbitre du moment et échéances à venir |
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
| `GET /api/quiz`, `POST /api/quiz/{id}/reponses` | Dashboard | Questions, fautes à juger et cartes de révision, dernière réponse donnée |
| `POST /api/quiz` | Reprise de questions | Question ajoutée ou mise à jour, ses réponses sont gardées |
| `GET /api/matchs/{id}/preparation`, `PUT /api/matchs/{id}/preparation` | Dashboard | Checklist d'avant-match, propre à chaque match |
| `GET /api/progres` | Dashboard | Critères à travailler au prochain match, avec la raison et les exercices notés |
| `GET /api/matchs/{id}/export` | Dashboard, LLM | Compte rendu en Markdown (`?format=json` pour le JSON brut) |
| `GET /api/sauvegardes`, `GET /api/sauvegardes/derniere` | Dashboard | Copies de la base : date, nombre, téléchargement de la dernière |
| `GET /api/montre` | Dashboard | État de la montre : dernière synchronisation, timelines reçues |
| `GET /api/montre/matchs` | Montre (via l'iPhone) | Matchs à venir, format compact |
| `POST /api/montre/comptes-rendus` | Montre (via l'iPhone) | Compte rendu d'un match terminé (timeline, arrêts, sprints) |
