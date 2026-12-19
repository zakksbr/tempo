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

    // System.getTimer() compte les ms depuis le démarrage de la montre et
    // repasse en négatif après environ 24 jours : on ne compare jamais deux
    // instants, seulement l'écart entre eux (juste même après ce passage).
    var dernierToucher = null;

    function estStart(evenement) {
        var touche = evenement.getKey();
        return touche == WatchUi.KEY_ENTER || touche == WatchUi.KEY_START;
    }

    function noterToucher() {
        dernierToucher = System.getTimer();
    }

    function toucherRecent() {
        return Boutons.ecart(dernierToucher, System.getTimer()) < DELAI_TOUCHER;
    }

    // Écart en ms entre deux valeurs de System.getTimer() ; très grand si debut est null.
    function ecart(debut, maintenant) {
        if (debut == null) {
            return 0x7FFFFFFF;
        }
        var e = maintenant - debut;
        return (e < 0) ? 0x7FFFFFFF : e;
    }
}

// BACK maintenu (≥ 0,8 s) pour revenir en arrière dans les saisies :
// un appui court par erreur ne fait plus rien perdre.
// La durée se mesure entre onKeyPressed et onKeyReleased. Si la montre
// n'envoie jamais onKeyPressed, BACK garde son comportement normal
// (sinon on ne pourrait plus revenir en arrière du tout).
module Retour {

    const MAINTIEN = 800;   // ms

    var pressionsRecues = false;
    var debut = null;

    function estBack(evenement) {
        return evenement.getKey() == WatchUi.KEY_ESC;
    }

    function presse() {
        pressionsRecues = true;
        debut = System.getTimer();
    }

    // Au relâchement : true si BACK a été maintenu assez longtemps.
    function relache() {
        var maintenu = debut != null && Boutons.ecart(debut, System.getTimer()) >= MAINTIEN;
        debut = null;
        return maintenu;
    }

    // onKey(BACK) : la montre envoie-t-elle les appuis séparément ?
    function mesurable() {
        return pressionsRecues;
    }
}
