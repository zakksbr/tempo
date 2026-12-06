import Toybox.Application;
import Toybox.Lang;
import Toybox.WatchUi;

// Réglages du match depuis la montre, avant le coup d'envoi (UP maintenu).
// Utile quand l'appli est installée à la main : les réglages de l'appli
// Garmin Connect ne s'affichent que pour une appli installée depuis le store.
class ReglagesMatch {

    var cible;   // réglage en cours de modification

    function initialize() {
        cible = null;
    }

    function ouvrir() {
        var match = getApp().match;
        Choix.afficher("RÉGLAGES", [
            ["role", "Rôle", Categories.libelleRole(match.role), null],
            ["competition", "Compétition", Categories.libelleCompetition(match.competition), null],
            ["categorie", "Catégorie", Categories.libelle(match.categorie), null],
            ["blanc", "Carton blanc", match.cartonBlanc ? "Autorisé" : "Non autorisé", null],
            ["couleurDomicile", "Couleur " + match.equipes[0], null, match.couleurs[0]],
            ["couleurExterieur", "Couleur " + match.equipes[1], null, match.couleurs[1]]
        ], method(:surReglage), false);
    }

    function surReglage(id) {
        cible = id;
        if (id.equals("categorie")) {
            Choix.afficher("CATÉGORIE", [
                [0, Categories.libelle(0), "2 × 40", null],
                [1, Categories.libelle(1), "2 × 45", null],
                [2, Categories.libelle(2), "2 × 45", null],
                [3, Categories.libelle(3), "2 × 45", null]
            ], method(:surValeur), true);
        } else if (id.equals("role")) {
            Choix.afficher("RÔLE", [
                [Categories.CENTRAL, "Central", null, null],
                [Categories.ASSISTANT, "Assistant", "chrono et remplacements", null]
            ], method(:surValeur), true);
        } else if (id.equals("competition")) {
            Choix.afficher("COMPÉTITION", [
                [Categories.CHAMPIONNAT, "Championnat", null, null],
                [Categories.COUPE_PROL, "Coupe · prol.", "prolongations puis t.a.b.", null],
                [Categories.COUPE_TAB, "Coupe · t.a.b.", "tirs au but directement", null]
            ], method(:surValeur), true);
        } else if (id.equals("blanc")) {
            Choix.afficher("CARTON BLANC", [
                [true, "Autorisé", null, null],
                [false, "Non autorisé", null, null]
            ], method(:surValeur), true);
        } else {
            var noms = ["Bleu", "Rouge", "Vert", "Jaune", "Orange", "Blanc", "Violet", "Gris"];
            var options = [];
            for (var i = 0; i < noms.size(); i += 1) {
                options.add([i, noms[i], null, Couleurs.equipe(i)]);
            }
            Choix.afficher("COULEUR", options, method(:surValeur), true);
        }
    }

    function surValeur(valeur) {
        var app = getApp();
        Application.Properties.setValue(cible.equals("blanc") ? "cartonBlanc" : cible, valeur);
        app.match = app.nouveauMatch();
        app.sauvegarder();
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }
}
