import Toybox.Lang;
import Toybox.Time;

// Saisie d'un changement (arbitre central comme assistant) : équipe,
// numéro sortant, numéro entrant. La minute est relevée à l'ouverture.
// Depuis le menu en central, avec UP en mode assistant.
class SaisieRemplacement {

    var minute;
    var equipe;
    var sortant;

    function initialize() {
        minute = null;
        equipe = null;
        sortant = null;
    }

    // remplacer = true depuis le menu (remplace sa vue), false depuis l'écran principal.
    function demarrer(remplacer) {
        var match = getApp().match;
        minute = match.minuteTexte(Time.now().value());
        Choix.equipes("Changement à la " + minute + "e", match, method(:surEquipe), remplacer);
    }

    function surEquipe(id) {
        equipe = id;
        NumeroPicker.afficher(equipe, "sortant", NumeroPicker.DEPART, method(:surSortant));
    }

    function surSortant(numero) {
        sortant = numero;
        NumeroPicker.afficher(equipe, "entrant", NumeroPicker.DEPART_REMPLACANT, method(:surEntrant));
    }

    function surEntrant(entrant) {
        var app = getApp();
        var match = app.match;
        match.ajouterRemplacement(equipe, sortant, entrant, minute, Time.now().value());
        app.sauvegarder();
        Toast.afficher("Changement " + match.equipes[equipe],
            sortant.toString() + " > " + entrant.toString() + ", " + minute + "'", null);
    }
}
