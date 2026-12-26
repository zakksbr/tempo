# Tempo, montre

[![Appli montre](https://github.com/zakksbr/tempo/actions/workflows/watch.yml/badge.svg)](https://github.com/zakksbr/tempo/actions/workflows/watch.yml)

Application Connect IQ pour Garmin Forerunner 165, écrite en Monkey C. Elle se pilote aux boutons, jamais à l'écran tactile, et fonctionne sans téléphone pendant le match.

## Pendant le match

- Chrono continu, compteur d'arrêts et temps additionnel proposé. Chaque période se lance à la main.
- Buts, cartons (numéro et motif IFAB), remplacements, exclusions de 10 min et chronos de blessure
- Vibrations : 10 min avant la fin, fin de période, fin d'exclusion, et rappel de concentration toutes les 10 min pour le central
- Prolongations et tirs au but, selon le type de match
- Mode assistant : chrono et remplacements seulement
- Activité « Football » dans Garmin Connect : GPS, cardio et sprints au-dessus de 18 km/h

## Boutons

| Bouton | Pendant le jeu |
| --- | --- |
| START | Arrêt et reprise du jeu, lancement des périodes |
| UP | But, ou remplacement en mode assistant |
| DOWN | Carton |
| BACK | Timeline. Maintenu 1,5 s dans une saisie : revenir en arrière |
| UP maintenu | Menu |

## Échanges avec le serveur

Ils passent par l'appli Garmin Connect de l'iPhone. La montre télécharge les matchs à venir, puis envoie le compte rendu après le match. Sans téléphone, il attend la prochaine synchronisation.

Chaque saisie est sauvegardée : si l'appli se ferme, le match reprend où il en était.

L'adresse du serveur est dans `resources/settings/serveur.xml`, non versionné. Modèle : `serveur.exemple.xml`.

## Organisation

- `source/modele/` : règles du match, sans écran, ni stockage, ni réseau
- `source/flux/` : actions du match, échéances, saisies et menu
- `source/vues/` : écrans et listes
- `source/stockage/`, `source/reseau/` : sauvegarde du match, file d'envoi, échanges avec le serveur
- `source/outils/` : dessin, couleurs, vibrations
- `source/tests/` : tests unitaires : règles du match, sauvegarde, boutons, file des comptes rendus
- `resources/` : textes, icône et réglages

## Tests

À chaque push, `.github/workflows/watch.yml` compile l'appli et lance les tests dans le simulateur Connect IQ.
