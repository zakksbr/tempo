import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

// Réglages du match depuis la montre, avant le coup d'envoi (UP maintenu) :
// noms et couleurs des équipes, rôle, compétition, catégorie, carton blanc,
// rappel toutes les 10 min, et timeline des matchs précédents.
// Utile quand l'appli est installée à la main : les réglages de l'appli
// Garmin Connect ne s'affichent que pour une appli installée depuis le store.

// Saisie du nom d'une équipe au clavier de la montre.
class NomEquipeDelegate extends WatchUi.TextPickerDelegate {

    var cle;   // "equipeDomicile" ou "equipeExterieur"

    function initialize(propriete) {
        TextPickerDelegate.initialize();
        cle = propriete;
    }

    function onTextEntered(texte, change) {
        var nom = Format.abreviation(texte, "");
        if (nom.length() > 0) {
            var app = getApp();
            Application.Properties.setValue(cle, nom);
            app.match.equipes[cle.equals("equipeDomicile") ? 0 : 1] = nom;
            app.sauvegarder();
        }
        return true;
    }

    function onCancel() {
        return true;
    }
}

class ReglagesMatch {

    var cible;   // réglage en cours de modification

    function initialize() {
        cible = null;
    }

    function ouvrir() {
        var match = getApp().match;
        var options = [];
        if (WatchUi has :TextPicker) {
            options.add(["nomDomicile", "Domicile", match.equipes[0], null]);
            options.add(["nomExterieur", "Extérieur", match.equipes[1], null]);
        }
        var reglages = [
            ["role", "Rôle", Categories.libelleRole(match.role), null],
            ["competition", "Compétition", Categories.libelleCompetition(match.competition), null],
            ["categorie", "Catégorie", Categories.libelle(match.categorie), null],
            ["duree", "Durée", "2 × " + match.dureePeriode().toString() + " min", null],
            ["blanc", "Carton blanc", match.cartonBlanc ? "Autorisé" : "Non autorisé", null],
            ["rappel", "Rappel 10 min", getApp().lireReglage("rappel", true) ? "Activé" : "Désactivé", null],
            ["couleurDomicile", "Couleur " + match.equipes[0], null, match.couleurs[0]],
            ["couleurExterieur", "Couleur " + match.equipes[1], null, match.couleurs[1]],
            ["historique", "Matchs précédents", "timeline", null],
            ["accueil", "Accueil", "matchs chargés, synchro", null]
        ];
        options.addAll(reglages);
        Choix.menu("Réglages", options, method(:surReglage), false);
    }

    function surReglage(id) {
        cible = id;
        if (id.equals("nomDomicile")) {
            saisirNom(0, "equipeDomicile");
        } else if (id.equals("nomExterieur")) {
            saisirNom(1, "equipeExterieur");
        } else if (id.equals("historique")) {
            afficherHistorique();
        } else if (id.equals("accueil")) {
            // retire la liste des réglages, puis remplace l'écran principal par l'accueil
            WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
            Accueil.afficher();
        } else {
            var liste = valeursPossibles(id);
            Choix.menu(liste[0], liste[1], method(:surValeur), true);
        }
    }

    function saisirNom(equipe, propriete) {
        WatchUi.switchToView(new WatchUi.TextPicker(getApp().match.equipes[equipe]),
            new NomEquipeDelegate(propriete), WatchUi.SLIDE_IMMEDIATE);
    }

    // [titre, options] de la liste ouverte pour un réglage.
    function valeursPossibles(id) {
        if (id.equals("duree")) {
            return ["Durée", durees()];
        }
        if (id.equals("categorie")) {
            return ["Catégorie", categories()];
        }
        if (id.equals("role")) {
            return ["Rôle", [
                [Categories.CENTRAL, "Central", null, null],
                [Categories.ASSISTANT, "Assistant", "chrono et changements", null]
            ]];
        }
        if (id.equals("competition")) {
            return ["Compétition", [
                [Categories.CHAMPIONNAT, "Championnat", null, null],
                [Categories.COUPE_PROL, "Coupe · prol.", "prolongations puis t.a.b.", null],
                [Categories.COUPE_TAB, "Coupe · t.a.b.", "tirs au but directement", null]
            ]];
        }
        if (id.equals("blanc")) {
            return ["Carton blanc", [
                [true, "Autorisé", null, null],
                [false, "Non autorisé", null, null]
            ]];
        }
        if (id.equals("rappel")) {
            return ["Rappel 10 min", [
                [true, "Activé", "assistants, axe", null],
                [false, "Désactivé", null, null]
            ]];
        }
        return ["Couleur", couleurs()];
    }

    function durees() {
        var options = [[0, "Selon catégorie",
            "2 × " + Categories.dureePeriode(getApp().match.categorie).toString() + " min", null]];
        for (var minutes = 30; minutes <= 45; minutes += 5) {
            options.add([minutes, "2 × " + minutes.toString() + " min", null, null]);
        }
        return options;
    }

    function categories() {
        var options = [];
        for (var i = 0; i < 4; i += 1) {
            options.add([i, Categories.libelle(i), "2 × " + Categories.dureePeriode(i).toString(), null]);
        }
        return options;
    }

    function couleurs() {
        var noms = ["Bleu", "Rouge", "Vert", "Jaune", "Orange", "Blanc", "Violet", "Gris"];
        var options = [];
        for (var i = 0; i < noms.size(); i += 1) {
            options.add([i, noms[i], null, Couleurs.equipe(i)]);
        }
        return options;
    }

    // Le réglage s'applique au match en cours (y compris un match chargé depuis
    // le dashboard) et devient la valeur par défaut des prochains nouveaux matchs.
    function surValeur(valeur) {
        var app = getApp();
        var m = app.match;
        var cle = cible.equals("blanc") ? "cartonBlanc" : cible;
        Application.Properties.setValue(cle, valeur);
        if (cle.equals("role")) {
            m.role = valeur;
        } else if (cle.equals("competition")) {
            m.competition = valeur;
        } else if (cle.equals("categorie")) {
            m.categorie = valeur;
        } else if (cle.equals("cartonBlanc")) {
            m.cartonBlanc = valeur;
        } else if (cle.equals("duree")) {
            m.duree = (valeur == 0) ? null : valeur;
        } else if (cle.equals("couleurDomicile")) {
            m.couleurs[0] = Couleurs.equipe(valeur);
        } else if (cle.equals("couleurExterieur")) {
            m.couleurs[1] = Couleurs.equipe(valeur);
        }
        app.sauvegarder();
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    // Matchs terminés gardés sur la montre (Sauvegarde.historique).
    function afficherHistorique() {
        var liste = Sauvegarde.historique();
        if (liste.size() == 0) {
            Toast.afficher("Aucun match", "terminé sur la montre", null);
            return;
        }
        var options = [];
        for (var i = 0; i < liste.size(); i += 1) {
            var m = Serialisation.depuisArchive(liste[i]);
            options.add([i, m.equipes[0] + " " + m.score(0).toString() + "-" + m.score(1).toString() + " " + m.equipes[1],
                Format.dateCourte(liste[i]["date"]), null]);
        }
        Choix.menu("Matchs précédents", options, method(:surMatchPrecedent), true);
    }

    function surMatchPrecedent(index) {
        var liste = Sauvegarde.historique();
        Timeline.afficherMatch(Serialisation.depuisArchive(liste[index]), true);
    }
}
