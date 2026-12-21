import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Confirmation à la Garmin : coche verte face à START, croix rouge face à BACK.
// Le rappel reçoit true (START) ou false (BACK) et gère lui-même la suite
// (popView, switchToView…).
class ConfirmerView extends WatchUi.View {

    var question;
    var detail;

    function initialize(texteQuestion, texteDetail) {
        View.initialize();
        question = texteQuestion;
        detail = texteDetail;
    }

    function onUpdate(dc) {
        Dessin.fond(dc);
        Dessin.lignes(dc, 190, 46, question, Graphics.COLOR_WHITE, Dessin.SANS_ANNEAU);
        if (detail != null) {
            Dessin.lignes(dc, 314, 28, detail, Couleurs.GRIS, Dessin.SANS_ANNEAU);
        }
        Dessin.coche(dc, 113);
        Dessin.croix(dc, 277);
    }
}

class ConfirmerDelegate extends DelegueStart {

    var rappel;
    var ouvertA;   // System.getTimer() à l'ouverture

    function initialize(methode) {
        DelegueStart.initialize();
        rappel = methode;
        ouvertA = System.getTimer();
    }

    function appuiStart() {
        rappel.invoke(true);
    }

    // BACK : non. La fin de l'appui sur BACK qui a ouvert la confirmation
    // (BACK maintenu, second appui) est ignorée.
    function onBack() {
        var maintenant = System.getTimer();
        if (Retour.suiteDuMaintien(maintenant) || Boutons.ecart(ouvertA, maintenant) < 500) {
            return true;
        }
        Retour.consommer(maintenant);
        rappel.invoke(false);
        return true;
    }
}

module Confirmer {

    // remplacer = true : remplace la vue courante, sinon s'empile dessus.
    function demander(question, detail, rappel, remplacer) {
        var vue = new ConfirmerView(question, detail);
        var delegue = new ConfirmerDelegate(rappel);
        if (remplacer) {
            WatchUi.switchToView(vue, delegue, WatchUi.SLIDE_IMMEDIATE);
        } else {
            WatchUi.pushView(vue, delegue, WatchUi.SLIDE_IMMEDIATE);
        }
    }
}
