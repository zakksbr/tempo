import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Boutons communs aux écrans dessinés par l'appli : START par le vrai bouton
// seulement, écran tactile ignoré (fausses saisies sous la pluie).
// Un écran définit appuiStart() ; voir Boutons pour la façon dont la montre
// envoie ses événements.
class DelegueStart extends WatchUi.BehaviorDelegate {

    function initialize() {
        BehaviorDelegate.initialize();
    }

    function appuiStart() {
    }

    function onKey(evenement) {
        if (Boutons.estStart(evenement)) {
            recevoirStart();
            return true;
        }
        return false;
    }

    // START arrivé sous forme de comportement : accepté sauf juste après un toucher.
    function onSelect() {
        if (!Boutons.toucherRecent()) {
            recevoirStart();
        }
        return true;
    }

    // Un même appui sur START ne compte qu'une fois (onKey puis onSelect).
    function recevoirStart() {
        if (Boutons.startAccepte(System.getTimer())) {
            appuiStart();
        }
    }

    function onTap(evenement) {
        return ignorerToucher();
    }

    function onSwipe(evenement) {
        return ignorerToucher();
    }

    function onHold(evenement) {
        return ignorerToucher();
    }

    function onRelease(evenement) {
        return ignorerToucher();
    }

    function ignorerToucher() {
        Boutons.noterToucher();
        return true;
    }
}

// START, plus BACK compté une seule fois par appui, court ou maintenu (voir Retour).
// Un écran définit appuiBack(), et actionBackMaintenu() s'il réagit au maintien.
class DelegueStartBack extends DelegueStart {

    function initialize() {
        DelegueStart.initialize();
    }

    function appuiBack() {
    }

    // Action lancée au bout de 1,5 s de BACK maintenu, null s'il n'y en a pas.
    function actionBackMaintenu() {
        return null;
    }

    function onKeyPressed(evenement) {
        if (Retour.estBack(evenement)) {
            Retour.presse(actionBackMaintenu());
        }
        return false;
    }

    function onKeyReleased(evenement) {
        if (!Retour.estBack(evenement)) {
            return false;
        }
        if (!Retour.relache()) {
            recevoirBack(true);
        }
        return true;
    }

    function onKey(evenement) {
        if (Retour.estBack(evenement)) {
            recevoirBack(false);
            return true;
        }
        return DelegueStart.onKey(evenement);
    }

    function onBack() {
        recevoirBack(false);
        return true;
    }

    function recevoirBack(relachement) {
        if (Retour.appuiCourt(relachement, System.getTimer())) {
            appuiBack();
        }
    }
}
