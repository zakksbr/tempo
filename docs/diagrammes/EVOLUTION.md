# Évolution des diagrammes

Les diagrammes à jour sont dans ce dossier. Chaque version passée est gardée dans `historique/`. Tous existent en fichier UMLet (`.uxf`) et en image (`.svg`).

Le besoin a été exprimé et le cahier des charges rédigé en novembre 2026. Les diagrammes en découlent.

| Version | Date | Dossier | Contexte |
| --- | --- | --- | --- |
| 1 | 5 et 6 décembre 2026 | [`historique/1-analyse/`](historique/1-analyse) | Analyse faite avant de coder, à partir du cahier des charges |
| 2 | 24 décembre 2026 | [`historique/2-serveur-et-iphone/`](historique/2-serveur-et-iphone) | La montre a servi en match ; le serveur, le site et l'appli iPhone existent |
| 3 | 26 décembre 2026 | ce dossier | L'onglet Formation remplace la révision, les séances physiques se suivent sur l'iPhone |

## De la version 1 à la version 2

### Paquets

Trois paquets s'ajoutent : « Accès et accueil », « Débrief et progrès » et « Révision ». Ils ont chacun leur diagramme de cas d'utilisation.

| Version 1 | Version 2 |
| --- | --- |
| ![Paquets, version 1](historique/1-analyse/paquets.svg) | ![Paquets, version 2](historique/2-serveur-et-iphone/paquets.svg) |

### Acteurs

`:VISITEUR` arrive avec la démonstration ouverte sans compte, `:YOUTUBE` avec les questions filmées.

| Version 1 | Version 2 |
| --- | --- |
| ![Contexte statique, version 1](historique/1-analyse/contexteStatique.svg) | ![Contexte statique, version 2](historique/2-serveur-et-iphone/contexteStatique.svg) |

### Cas d'utilisation

- **Préparation du match.** « Charger le match du jour » devient « synchroniser la montre » puis « choisir un match » : la montre garde tous les matchs à venir. Modifier, supprimer et préparer un match s'ajoutent.
- **Chronométrage.** La pause se démarre et se termine à la main. Un rappel de concentration revient toutes les 10 minutes.
- **Saisie des événements.** Le remplacement n'est plus réservé au mode assistant (6 décembre). Le chrono de blessure s'arrête seul à la fin de son décompte.
- **Synchronisation et analyse.** Le fichier FIT est remplacé par le fichier Garmin (TCX ou GPX). La timeline se corrige après le match, et la base est copiée chaque jour. Les statistiques de la saison passent dans « Débrief et progrès ».

| Version 1 | Version 2 |
| --- | --- |
| ![Préparation, version 1](historique/1-analyse/CU-preparation.svg) | ![Préparation, version 2](historique/2-serveur-et-iphone/CU-preparation.svg) |
| ![Chronométrage, version 1](historique/1-analyse/CU-chronometrage.svg) | ![Chronométrage, version 2](historique/2-serveur-et-iphone/CU-chronometrage.svg) |
| ![Analyse, version 1](historique/1-analyse/CU-analyse.svg) | ![Analyse, version 2](historique/2-serveur-et-iphone/CU-analyse.svg) |

« Échauffement » et « Mesures physiques » ne changent pas.

### Classes

Dans `classes.uxf`, le match reçoit une épreuve (championnat ou coupe) et l'équipe une abréviation, seule envoyée à la montre. Le tir au but perd le numéro du tireur : en match, un appui par tir suffit.

`classes-suivi.uxf` est nouveau. Il décrit ce qui se passe après le match : grille d'observation, débriefs, conseils, fiches et questions.

| Version 1 | Version 2 |
| --- | --- |
| ![Classes, version 1](historique/1-analyse/classes.svg) | ![Classes, version 2](historique/2-serveur-et-iphone/classes.svg) |
| | ![Classes du suivi, version 2](historique/2-serveur-et-iphone/classes-suivi.svg) |

### États du match

Le rappel de concentration s'ajoute à la période en cours. La pause attend une validation avant le coup d'envoi suivant. L'échauffement est marqué « prévu ».

| Version 1 | Version 2 |
| --- | --- |
| ![États, version 1](historique/1-analyse/etats-match.svg) | ![États, version 2](historique/2-serveur-et-iphone/etats-match.svg) |

### Architecture

Le serveur MCP quitte le serveur pour le Mac, dans l'appli Claude. Claude et Qwen écrivent les débriefs depuis le serveur, et le Mac garde une copie de la base.

| Version 1 | Version 2 |
| --- | --- |
| ![Architecture, version 1](historique/1-analyse/architecture.svg) | ![Architecture, version 2](historique/2-serveur-et-iphone/architecture.svg) |

## De la version 2 à la version 3

### Paquets

« Révision » devient « Formation » : l'arbitre ne relit plus seulement ses fiches, il juge des fautes filmées. « Échauffement », prévu sur la montre et jamais programmé, devient « Séances physiques » : l'échauffement et les entraînements se suivent sur l'iPhone. `:HORLOGE` agit aussi sur l'accueil, où la fiche d'arbitre change toutes les 10 minutes.

| Version 2 | Version 3 |
| --- | --- |
| ![Paquets, version 2](historique/2-serveur-et-iphone/paquets.svg) | ![Paquets, version 3](paquets.svg) |

### Cas d'utilisation

- **Séances physiques.** L'arbitre avance d'exercice en exercice, revient en arrière ou met en pause. Les temps comptés s'enchaînent seuls.
- **Formation.** « Juger une faute filmée », « consulter le bilan de ses jugements » et « réviser un paquet de cartes » s'ajoutent. La recherche porte sur toute la formation, plus seulement sur les lois.
- **Accès et accueil.** La fiche du jour devient une fiche renouvelée toutes les 10 minutes.
- **Préparation du match.** « Enregistrer un programme d'échauffement » disparaît : une séance est une fiche, qui se corrige comme les autres.

| Version 2 | Version 3 |
| --- | --- |
| ![Échauffement, version 2](historique/2-serveur-et-iphone/CU-echauffement.svg) | ![Séances physiques, version 3](CU-seances.svg) |
| ![Révision, version 2](historique/2-serveur-et-iphone/CU-revision.svg) | ![Formation, version 3](CU-formation.svg) |
| ![Accès, version 2](historique/2-serveur-et-iphone/CU-acces.svg) | ![Accès, version 3](CU-acces.svg) |

### Classes

Le programme d'échauffement quitte `classes.uxf`. Dans `classes-suivi.uxf`, une fiche peut donner un programme, fait de parties, d'exercices et de temps comptés. La réponse à une question garde le choix donné, pour distinguer une faute manquée d'une faute sifflée à tort. Une question rangée dans un rayon est une carte de révision.

| Version 2 | Version 3 |
| --- | --- |
| ![Classes du suivi, version 2](historique/2-serveur-et-iphone/classes-suivi.svg) | ![Classes du suivi, version 3](classes-suivi.svg) |

### États du match

L'état « Échauffement » disparaît : un match choisi sur la montre attend directement le coup d'envoi.

| Version 2 | Version 3 |
| --- | --- |
| ![États, version 2](historique/2-serveur-et-iphone/etats-match.svg) | ![États, version 3](etats-match.svg) |
