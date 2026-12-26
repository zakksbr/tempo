# Tempo, site

[![Serveur et dashboard](https://github.com/zakksbr/tempo/actions/workflows/serveur-web.yml/badge.svg)](https://github.com/zakksbr/tempo/actions/workflows/serveur-web.yml)

Site de Tempo, en React et Vite, sans autre dépendance à l'exécution. Pensé pour le téléphone, il passe à deux colonnes sur ordinateur.

## Onglets

- **Accueil :** une fiche d'arbitre, renouvelée toutes les dix minutes, puis le prochain match et les échéances de la saison
- **Matchs :** résumé, timeline, données physiques et débrief de chaque match
- **Préparer :** checklist et déroulé du prochain match, échauffements et séances d'entraînement
- **Formation :** cartes de révision sourcées, recherche, fautes filmées à juger, lois du jeu, quiz, placements et phrases prêtes
- **Progrès :** critères de la grille à travailler et évolution sur la saison

## Organisation

- `src/App.jsx` : adresses, menu et disposition
- `src/api.js` : appels au serveur
- `src/quiz.js`, `fiches.js`, `heatmap.js`, `terrain.js`, `regles.js` : calculs et listes, sans affichage
- `src/vues/` : les écrans, un dossier par sujet
- `src/styles.css` : toute la mise en forme
- `public/` : icônes

## Fonctionnement

Les notes s'enregistrent sans bouton, peu après la dernière frappe ou en quittant l'écran. Tant qu'une réponse de Claude ou de Qwen est attendue, le site interroge le serveur toutes les deux secondes.

Les vidéos passent par le lecteur YouTube. La lecture s'arrête quand la question se pose, puis reprend avec l'explication une fois la réponse donnée.

En développement, `npm run dev` renvoie les appels `/api` vers le serveur local. En production, le site compilé est servi par le serveur.

## Tests

`npm test` lance Vitest dans un faux navigateur : les calculs, puis les écrans devant un faux serveur (saisies envoyées, refus, réseau coupé puis revenu). Un test compare aussi les listes de motifs, de couleurs et de catégories à celles du serveur, de la montre et de l'iPhone.
