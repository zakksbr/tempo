import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Distinguer le vrai bouton START d'un toucher de l'écran.
// Le bouton START arrive par onKey (KEY_ENTER ou KEY_START selon l'appareil).
// Un toucher arrive par onTap, onHold ou onRelease, et peut ensuite être
// transformé en onSelect par la montre : un onSelect qui suit de près un
// toucher est ignoré, un onSelect sans toucher vient du bouton.
module Boutons {

    const DELAI_TOUCHER = 600;   // ms

    var dernierToucher = -100000;

    function estStart(evenement) {
        var touche = evenement.getKey();
        return touche == WatchUi.KEY_ENTER || touche == WatchUi.KEY_START;
    }

    function noterToucher() {
        dernierToucher = System.getTimer();
    }

    function toucherRecent() {
        return System.getTimer() - dernierToucher < DELAI_TOUCHER;
    }
}
