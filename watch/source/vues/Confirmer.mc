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
        var w = dc.getWidth();
        var h = dc.getHeight();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        Dessin.texte(dc, w / 2, h * 44 / 100, Graphics.FONT_SMALL, question, Graphics.COLOR_WHITE);
        if (detail != null) {
            Dessin.texte(dc, w / 2, h * 64 / 100, Graphics.FONT_XTINY, detail, Couleurs.GRIS);
        }
        Dessin.coche(dc);
        Dessin.croix(dc);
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
