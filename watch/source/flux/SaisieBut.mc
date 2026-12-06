import Toybox.Lang;
import Toybox.Time;

// Saisie d'un but (maquette 04) : équipe, puis numéro du buteur.
// La minute est relevée à l'ouverture de la saisie.
class SaisieBut {

    var minute;
    var equipe;

    function initialize() {
        minute = null;
        equipe = null;
    }

    function demarrer() {
        minute = getApp().match.minuteTexte(Time.now().value());
        Choix.equipes("BUT · " + minute + "'", getApp().match, method(:surEquipe), false);
    }

    function surEquipe(id) {
        equipe = id;
        NumeroPicker.afficher(getApp().match.equipes[equipe] + " · BUTEUR", method(:surNumero));
    }

    function surNumero(numero) {
        var app = getApp();
        var match = app.match;
        match.ajouterBut(equipe, numero, Time.now().value());
        // la minute retenue est celle de l'ouverture de la saisie
        match.journal.dernier()["min"] = minute;
        app.sauvegarder();
        Toast.afficher(match.equipes[0] + " " + match.score(0).toString() + "-" + match.score(1).toString() + " " + match.equipes[1],
            "BUT · " + minute + "' · buteur " + numero.toString(), null);
    }
}
