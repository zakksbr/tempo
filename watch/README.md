# Tempo — appli montre (V1a, V1b, V2)

Application Connect IQ pour Garmin Forerunner 165, écrite en Monkey C.

## Contenu de la V1a

- Chrono continu sur tout le match (0 → 45+, puis 45 → 90+), arrêté manuellement depuis le menu
- Compteur d'arrêts (START, vibration à chaque arrêt et reprise) et temps additionnel proposé, ajustable (UP / DOWN)
- Vibrations : 10 min avant la fin, fin du temps réglementaire, fin du temps additionnel, 10 min de mi-temps, fin d'exclusion et fin du chrono blessure (trois vibrations longues)
- Rappel de concentration toutes les 10 min de jeu pour le central (deux impulsions brèves, « Assistants ? Axe ? » pendant 5 s) : attend la fin d'un arrêt, d'une blessure ou d'une saisie, s'arrête avant l'alerte de fin de période, se coupe dans les réglages
- Chaque chrono se lance à la main : coup d'envoi de la 1re période (START), chrono de la mi-temps (START après la fin de période), fin de la mi-temps (START puis validation), coup d'envoi de la 2e période (START) ; l'écran tactile ne déclenche rien
- Buts (UP), cartons jaune / rouge / blanc avec numéro et motif IFAB (DOWN), second jaune
- Remplacements depuis le menu : équipe, numéro sortant, numéro entrant ; pendant la mi-temps avec UP, notés à la minute de reprise (45')
- Listes de saisie aux boutons : UP maintenu pour défiler vite (DOWN maintenu ouvre la musique de la montre), BACK maintenu 1,5 s ou deux appuis pour revenir en arrière (un seul appui ne fait rien perdre)
- Exclusions temporaires (10 min, figées pendant la mi-temps), chronos de blessure (arrêtés seuls à 1 min) ; les deux disparaissent de l'écran à la fin du décompte
- Timeline (BACK), annulation du dernier événement, menu (UP maintenu) ; après le match, timeline avec UP / DOWN, et timeline des 5 derniers matchs dans les réglages (Matchs précédents)
- Activité « Football » (GPS, cardio) enregistrée dans Garmin Connect, avec le tracé GPS des périodes de jeu (carte dans Garmin Connect et Strava) ; enregistrement en pause pendant la mi-temps et les pauses des prolongations, GPS gardé allumé
- Fin du match : suppression de l'activité avec BACK maintenu ou deux appuis ; si l'appli se ferme en plein match, l'activité déjà enregistrée est sauvée
- État du GPS : avant le coup d'envoi, anneau autour de l'écran et champ GPS (RECH. gris, FAIBLE rouge, MOYEN orange, OK vert) ; pendant le jeu, « GPS » en haut de l'écran tant que le signal est faible (rien pendant les pauses)
- Sauvegarde après chaque saisie : le match reprend si l'appli se ferme

## Contenu de la V1b

- Type de match réglé avant le coup d'envoi : championnat, coupe avec prolongations, coupe avec tirs au but directs
- Prolongations (2 × 15 min, chrono à partir de 90:00) si égalité à la fin de la 2e période ; pause avant les prolongations, pause entre les deux (vibration à 10 min, alerte à 15 min, la pause continue)
- Tirs au but : équipe qui commence, un appui par tir (UP marqué, DOWN raté), alternance automatique, mort subite, fin proposée dès que la séance est décidée, annulation du dernier tir depuis le menu
- Mode assistant : chrono et remplacements uniquement (UP : remplacement), sans compteur d'arrêts, buts ni cartons
- Sprints au-dessus de 18 km/h : comptés pendant le match, total sur l'écran de fin et dans l'activité

L'échauffement sur la montre passe en V2 : le programme viendra du serveur.

## Contenu de la V2

- Accueil au lancement : matchs chargés depuis le dashboard, synchronisation, nouveau match réglé sur la montre
- Synchronisation via l'appli Garmin Connect de l'iPhone (Tailscale actif) : envoi des timelines en attente, puis téléchargement de tous les matchs à venir, gardés sur la montre
- Après le match : compte rendu (timeline, arrêts, temps additionnel, sprints) envoyé au serveur dès l'enregistrement, ou à la prochaine synchronisation si le téléphone est injoignable
- Durée des périodes réglable (2 × 30 à 2 × 45), sinon selon la catégorie

Adresse du serveur : fichier `resources/settings/serveur.xml`, non versionné (modèle : `serveur.exemple.xml`, à copier dans `resources/settings/` sous le nom `serveur.xml`).

## Organisation

```
watch/
├── manifest.xml           appli, produit fr165, permissions
├── monkey.jungle
├── resources/
│   ├── strings/           textes des réglages
│   ├── drawables/         icône
│   └── settings/          réglages du match (équipes, couleurs, catégorie)
└── source/
    ├── TempoApp.mc        point d'entrée, minuteur d'une seconde
    ├── Enregistrement.mc  activité Football, GPS, cardio
    ├── modele/            règles du match : Match, Periode, Arrets, Journal, Exclusions… (ni écran, ni stockage, ni réseau)
    ├── stockage/          sauvegarde du match, historique, file d'envoi, matchs chargés
    ├── reseau/            échanges avec le serveur
    ├── vues/              écran principal, listes, numéros, confirmations
    ├── flux/              actions du match (Deroulement), échéances, saisies, menu, timeline
    ├── outils/            format, couleurs, dessin, vibrations
    └── tests/             tests unitaires
```

## Installer l'environnement

1. Télécharger le **SDK Manager** sur https://developer.garmin.com/connect-iq/sdk/, l'ouvrir, se connecter avec le compte Garmin.
2. Dans le SDK Manager : télécharger le **dernier SDK** (et l'activer), puis l'appareil **Forerunner 165** dans l'onglet *Devices*.
3. Dans VS Code : installer l'extension **Monkey C** (éditeur Garmin), puis redémarrer VS Code.
4. `Cmd + Shift + P` → **Monkey C: Verify Installation**.
5. `Cmd + Shift + P` → **Monkey C: Generate a Developer Key**. La clé (`.der`) se range hors du dépôt, par exemple `~/.garmin/developer_key.der` ; le `.gitignore` bloque de toute façon les `.der`.

## Lancer dans le simulateur

1. Ouvrir le dossier `watch/` dans VS Code (Fichier → Ouvrir le dossier).
2. Ouvrir `source/TempoApp.mc`, puis menu **Run → Run Without Debugging** (`Ctrl + F5`), appareil **fr165**.
3. Dans le simulateur : les boutons de la montre sont cliquables ; *Settings → Set Time / Simulation* permet d'accélérer le temps pour tester les alertes.

Tests : `Cmd + Shift + P` → **Monkey C: Run Tests**.

## Installer sur la montre

1. `Cmd + Shift + P` → **Monkey C: Build for Device**, appareil **fr165** : un fichier `Tempo.prg` est créé.
2. Brancher la montre au Mac en USB. La Forerunner 165 se connecte en MTP : sur macOS, utiliser **OpenMTP** (gratuit) pour voir ses fichiers.
3. Copier `Tempo.prg` dans le dossier `GARMIN/APPS` de la montre, puis débrancher.
4. Sur la montre : l'appli apparaît dans la liste des activités et applis.

## Réglages du match

Avant le coup d'envoi, **UP maintenu** ouvre les réglages sur la montre : rôle (central ou assistant), compétition, catégorie, carton blanc autorisé, rappel toutes les 10 min, couleurs des deux équipes.

Les noms des équipes, en abréviations de 6 caractères au plus, se saisissent sur la montre, dans ces mêmes réglages (*Équipe domicile*, *Équipe extérieur*, clavier de la montre). Ils restent en mémoire pour les matchs suivants. Autres possibilités :
- dans l'appli **Garmin Connect** de l'iPhone (*Appareil → Activités et applis → Tempo → Réglages*), mais ces réglages n'apparaissent que pour une appli installée depuis le store Connect IQ (une appli *beta* privée suffit) ;
- avec une appli installée à la main, en modifiant les valeurs par défaut dans `resources/settings/properties.xml` avant de recompiler.
