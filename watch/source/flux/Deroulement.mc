import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

// Actions qui font avancer le match, appelées par l'écran principal et le menu.
// Chacune modifie le match, l'activité enregistrée si besoin, puis vibre et
// sauvegarde. Aucune n'ouvre ni ne ferme d'écran.
module Deroulement {

    // Coup d'envoi d'une période.
    function lancerPeriode() {
        var app = getApp();
        app.match.demarrerPeriode(Time.now().value());
        app.enregistrement.demarrer();
        Deroulement.confirmer();
    }

    // suivant : état qui suit la période (Etat.PAUSE, TAB ou TERMINE).
    function terminerPeriode(suivant) {
        var app = getApp();
        app.match.terminerPeriodeVers(Time.now().value(), suivant);
        app.enregistrement.tour();
        if (suivant != Etat.TAB) {
            app.enregistrement.pause();
        }
        Deroulement.confirmer();
    }

    function lancerPause() {
        getApp().match.lancerPause(Time.now().value());
        Deroulement.confirmer();
    }

    function terminerPause() {
        getApp().match.terminerPause(Time.now().value());
        Deroulement.confirmer();
    }

    function basculerArret() {
        getApp().match.periode().arrets.basculer(Time.now().value());
        Deroulement.confirmer();
    }

    function validerTempsAdditionnel() {
        getApp().match.periode().validerTempsAdditionnel();
        Deroulement.confirmer();
    }

    function choisirPremierTireur(equipe) {
        getApp().match.tab.premier = equipe;
        getApp().sauvegarder();
    }

    function tirer(marque) {
        getApp().match.tab.tirer(marque);
        Deroulement.confirmer();
    }

    function annulerTir() {
        getApp().match.tab.annulerDernier();
        Deroulement.confirmer();
    }

    function terminerTirsAuBut() {
        var app = getApp();
        app.match.terminerTAB(Time.now().value());
        app.enregistrement.tour();
        app.enregistrement.pause();
        Deroulement.confirmer();
    }

    function annulerDernierEvenement() {
        getApp().match.annulerDernier();
        Deroulement.confirmer();
    }

    // Saisie prise en compte : vibration courte, sauvegarde, écran à jour.
    function confirmer() {
        Alertes.courte();
        getApp().sauvegarder();
        WatchUi.requestUpdate();
    }
}
