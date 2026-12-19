import Toybox.Application;
import Toybox.Lang;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;

// Réglages du match depuis la montre, avant le coup d'envoi (UP maintenu) :
// noms et couleurs des équipes, rôle, compétition, catégorie, carton blanc,
// et timeline des matchs précédents.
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
        var nom = texte.toUpper();
        if (nom.length() > 12) {
            nom = nom.substring(0, 12);
        }
        if (nom.length() > 0) {
            var app = getApp();
            Application.Properties.setValue(cle, nom);
            app.match = app.nouveauMatch();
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
            options.add(["nomDomicile", "Équipe domicile", match.equipes[0], null]);
            options.add(["nomExterieur", "Équipe extérieur", match.equipes[1], null]);
        }
        var reglages = [
            ["role", "Rôle", Categories.libelleRole(match.role), null],
            ["competition", "Compétition", Categories.libelleCompetition(match.competition), null],
            ["categorie", "Catégorie", Categories.libelle(match.categorie), null],
            ["blanc", "Carton blanc", match.cartonBlanc ? "Autorisé" : "Non autorisé", null],
            ["couleurDomicile", "Couleur " + match.equipes[0], null, match.couleurs[0]],
            ["couleurExterieur", "Couleur " + match.equipes[1], null, match.couleurs[1]],
            ["historique", "Matchs précédents", "timeline", null]
        ];
        options.addAll(reglages);
        Choix.menu("RÉGLAGES", options, method(:surReglage), false);
    }

    function surReglage(id) {
        cible = id;
        var match = getApp().match;
        if (id.equals("nomDomicile") || id.equals("nomExterieur")) {
            var domicile = id.equals("nomDomicile");
            WatchUi.switchToView(new WatchUi.TextPicker(match.equipes[domicile ? 0 : 1]),
                new NomEquipeDelegate(domicile ? "equipeDomicile" : "equipeExterieur"), WatchUi.SLIDE_IMMEDIATE);
            return;
        }
        if (id.equals("historique")) {
            afficherHistorique();
            return;
        }
        if (id.equals("categorie")) {
            Choix.menu("CATÉGORIE", [
                [0, Categories.libelle(0), "2 × 40", null],
                [1, Categories.libelle(1), "2 × 45", null],
                [2, Categories.libelle(2), "2 × 45", null],
                [3, Categories.libelle(3), "2 × 45", null]
            ], method(:surValeur), true);
        } else if (id.equals("role")) {
            Choix.menu("RÔLE", [
                [Categories.CENTRAL, "Central", null, null],
                [Categories.ASSISTANT, "Assistant", "chrono et remplacements", null]
            ], method(:surValeur), true);
        } else if (id.equals("competition")) {
            Choix.menu("COMPÉTITION", [
                [Categories.CHAMPIONNAT, "Championnat", null, null],
                [Categories.COUPE_PROL, "Coupe · prol.", "prolongations puis t.a.b.", null],
                [Categories.COUPE_TAB, "Coupe · t.a.b.", "tirs au but directement", null]
            ], method(:surValeur), true);
        } else if (id.equals("blanc")) {
            Choix.menu("CARTON BLANC", [
                [true, "Autorisé", null, null],
                [false, "Non autorisé", null, null]
            ], method(:surValeur), true);
        } else {
            var noms = ["Bleu", "Rouge", "Vert", "Jaune", "Orange", "Blanc", "Violet", "Gris"];
            var options = [];
            for (var i = 0; i < noms.size(); i += 1) {
                options.add([i, noms[i], null, Couleurs.equipe(i)]);
            }
            Choix.menu("COULEUR", options, method(:surValeur), true);
        }
    }

    function surValeur(valeur) {
        var app = getApp();
        Application.Properties.setValue(cible.equals("blanc") ? "cartonBlanc" : cible, valeur);
        app.match = app.nouveauMatch();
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
            var m = Sauvegarde.depuisArchive(liste[i]);
            options.add([i, m.equipes[0] + " " + m.score(0).toString() + "-" + m.score(1).toString() + " " + m.equipes[1],
                dateCourte(liste[i]["date"]), null]);
        }
        Choix.menu("MATCHS PRÉCÉDENTS", options, method(:surMatchPrecedent), true);
    }

    function surMatchPrecedent(index) {
        var liste = Sauvegarde.historique();
        Timeline.afficherMatch(Sauvegarde.depuisArchive(liste[index]), true);
    }

    // "19/12 15:30"
    function dateCourte(secondes) {
        if (secondes == null) {
            return null;
        }
        var d = Gregorian.info(new Time.Moment(secondes), Time.FORMAT_SHORT);
        return d.day.format("%02d") + "/" + d.month.format("%02d") + " "
            + d.hour.format("%02d") + ":" + d.min.format("%02d");
    }
}
