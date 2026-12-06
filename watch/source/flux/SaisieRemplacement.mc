import Toybox.Lang;
import Toybox.Time;

// Saisie d'un remplacement depuis le menu (arbitre central comme assistant) :
// équipe, numéro sortant, numéro entrant. La minute est relevée à l'ouverture.
class SaisieRemplacement {

    var minute;
    var equipe;
    var sortant;

    function initialize() {
        minute = null;
        equipe = null;
        sortant = null;
    }

    // Appelée depuis le menu : remplace la vue du menu.
    function demarrer() {
        var match = getApp().match;
        minute = match.minuteTexte(Time.now().value());
        Choix.equipes("CHANGEMENT · " + minute + "'", match, method(:surEquipe), true);
    }

    function surEquipe(id) {
        equipe = id;
        NumeroPicker.afficher(getApp().match.equipes[equipe] + " · SORTANT", method(:surSortant));
    }

    function surSortant(numero) {
        sortant = numero;
        NumeroPicker.afficher(getApp().match.equipes[equipe] + " · ENTRANT", method(:surEntrant));
    }

    function surEntrant(entrant) {
        var app = getApp();
        var match = app.match;
        match.ajouterRemplacement(equipe, sortant, entrant, Time.now().value());
        match.journal.dernier()["min"] = minute;
        app.sauvegarder();
        Toast.afficher("Changement " + match.equipes[equipe],
            sortant.toString() + " > " + entrant.toString() + " · " + minute + "'", null);
    }
}
