import Toybox.Lang;
import Toybox.Time;

// Lancement d'un chrono de blessure depuis le menu (maquette 05.2) :
// équipe, puis numéro. Le chrono s'affiche ensuite sur l'écran principal.
class SaisieBlessure {

    var equipe;

    function initialize() {
        equipe = null;
    }

    // Appelée depuis le menu : remplace la vue du menu.
    function demarrer() {
        Choix.equipes("BLESSURE · ÉQUIPE", getApp().match, method(:surEquipe), true);
    }

    function surEquipe(id) {
        equipe = id;
        NumeroPicker.afficher(getApp().match.equipes[equipe] + " · BLESSÉ", method(:surNumero));
    }

    function surNumero(numero) {
        var app = getApp();
        app.match.demarrerBlessure(equipe, numero, Time.now().value());
        app.sauvegarder();
        Toast.afficher("Blessure " + numero.toString(), app.match.equipes[equipe] + " · chrono lancé", null);
    }
}
