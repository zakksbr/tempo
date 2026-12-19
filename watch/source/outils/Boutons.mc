import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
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

// BACK maintenu 1,5 s pour revenir en arrière (ou quitter, supprimer) :
// un appui court par erreur ne fait rien perdre. L'action part d'elle-même
// au bout de 1,5 s, BACK encore enfoncé (minuteur lancé par onKeyPressed),
// sans dépendre du relâchement. Si la montre n'envoie jamais onKeyPressed,
// BACK garde son comportement normal (sinon plus de retour possible).
module Retour {

    const MAINTIEN = 1500;   // ms

    var pressionsRecues = false;
    var maintien = null;

    function estBack(evenement) {
        return evenement.getKey() == WatchUi.KEY_ESC;
    }

    // onKeyPressed(BACK) : action lancée si BACK est encore enfoncé dans 1,5 s.
    function presse(action) {
        pressionsRecues = true;
        if (maintien == null) {
            maintien = new MaintienBack();
        }
        maintien.lancer(action);
    }

    // onKeyReleased(BACK) : true si l'action a déjà eu lieu (BACK maintenu).
    function relache() {
        return (maintien != null) ? maintien.relacher() : false;
    }

    // Vue quittée (autre écran, musique, notification) : plus d'action en attente.
    function annuler() {
        if (maintien != null) {
            maintien.arreter();
        }
    }

    // onKey(BACK) : la montre envoie-t-elle les appuis séparément ?
    function mesurable() {
        return pressionsRecues;
    }
}

class MaintienBack {

    var minuteur;
    var action;
    var fait;

    function initialize() {
        minuteur = null;
        action = null;
        fait = false;
    }

    function lancer(methode) {
        arreter();
        fait = false;
        action = methode;
        if (methode != null) {
            minuteur = new Timer.Timer();
            minuteur.start(method(:fin), Retour.MAINTIEN, false);
        }
    }

    function fin() {
        minuteur = null;
        fait = true;
        var a = action;
        action = null;
        if (a != null) {
            Alertes.courte();
            a.invoke();
        }
    }

    function relacher() {
        var f = fait;
        arreter();
        fait = false;
        return f;
    }

    function arreter() {
        if (minuteur != null) {
            minuteur.stop();
            minuteur = null;
        }
        action = null;
    }
}
