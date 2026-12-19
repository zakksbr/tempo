import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Distinguer le vrai bouton START d'un toucher de l'écran.
// Selon l'appareil, le bouton START arrive par onKey (KEY_ENTER ou KEY_START)
// ou seulement par onSelect. Un toucher arrive par onTap, onSwipe, onHold ou
// onRelease, et peut ensuite être transformé en onSelect par la montre : un
// onSelect qui suit de près un toucher est ignoré.
module Boutons {

    const DELAI_TOUCHER = 600;   // ms
    const DELAI_START = 300;     // ms : deux événements START aussi proches = un seul appui

    // System.getTimer() compte les ms depuis le démarrage de la montre et
    // repasse en négatif après environ 24 jours : on ne compare jamais deux
    // instants, seulement l'écart entre eux (juste même après ce passage).
    var dernierToucher = null;
    var dernierStart = null;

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

    // Un appui sur START peut arriver deux fois (onKey puis onSelect) :
    // seul le premier compte, le second est ignoré par l'écran suivant.
    function startAccepte(maintenant) {
        if (Boutons.ecart(dernierStart, maintenant) < DELAI_START) {
            return false;
        }
        dernierStart = maintenant;
        return true;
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

// BACK dans les saisies : un appui par erreur ne fait rien perdre.
// Deux façons de revenir en arrière :
//   - BACK maintenu 1,5 s : l'action part d'elle-même, BACK encore enfoncé
//     (minuteur lancé par onKeyPressed), si la montre envoie onKeyPressed
//     au moment de l'appui ;
//   - deux appuis courts en moins de 3 s : toujours possible, quelle que soit
//     la façon dont la montre envoie les événements du bouton.
// Un même appui peut arriver par plusieurs événements (onKeyReleased, onKey,
// onBack) : appuiCourt() n'en compte qu'un.
module Retour {

    const MAINTIEN = 1500;       // ms
    const DELAI_DOUBLE = 3000;   // ms entre les deux appuis courts
    const SUITE = 5000;          // ms pendant lesquels la fin d'un appui maintenu est ignorée

    var relachesRecus = false;     // la montre envoie onKeyReleased(BACK)
    var dernierAppui = null;       // dernier appui court compté (System.getTimer)
    var premierAppui = null;       // premier des deux appuis courts, null sinon
    var consommeA = null;          // appui déjà traité par un autre écran (timeline, confirmation…)
    var maintien = null;           // MaintienBack

    function estBack(evenement) {
        return evenement.getKey() == WatchUi.KEY_ESC;
    }

    // onKeyPressed(BACK) : action lancée si BACK est encore enfoncé dans 1,5 s (null : aucune).
    function presse(action) {
        consommeA = null;
        if (maintien == null) {
            maintien = new MaintienBack();
        }
        maintien.lancer(action);
    }

    // onKeyReleased(BACK) : arrête le minuteur. true si l'action a déjà eu lieu
    // (BACK maintenu) : ce relâchement ne compte pas comme un appui court.
    function relache() {
        if (maintien == null) {
            return false;
        }
        maintien.arreter();
        return maintien.fait;
    }

    // Événements qui suivent un appui maintenu déjà traité (relâchement, onKey,
    // onBack), reçus par l'écran affiché ensuite : à ignorer.
    function suiteDuMaintien(maintenant) {
        return maintien != null && maintien.fait && Boutons.ecart(maintien.faitA, maintenant) < SUITE;
    }

    // Faut-il compter cet événement comme un appui court sur BACK ?
    // relachement = true pour onKeyReleased, false pour onKey ou onBack.
    // Dès que la montre envoie onKeyReleased, seul lui compte ; sinon onKey
    // ou onBack, une seule fois par appui.
    function appuiCourt(relachement, maintenant) {
        if (Retour.suiteDuMaintien(maintenant)) {
            return false;
        }
        if (Boutons.ecart(consommeA, maintenant) < 700) {
            consommeA = null;
            return false;
        }
        if (relachement) {
            if (!relachesRecus) {
                relachesRecus = true;
                // premier relâchement reçu : cet appui a peut-être déjà été compté par onKey
                if (Boutons.ecart(dernierAppui, maintenant) < 1500) {
                    return false;
                }
            }
        } else {
            if (relachesRecus) {
                return false;
            }
            if (Boutons.ecart(dernierAppui, maintenant) < 300) {
                return false;
            }
        }
        dernierAppui = maintenant;
        return true;
    }

    // Un écran qui se ferme sur BACK (timeline, confirmation…) : la fin de cet
    // appui, reçue par l'écran d'en dessous, ne compte pas.
    function consommer(maintenant) {
        consommeA = maintenant;
    }

    // Appui court dans une saisie : true au second appui en moins de 3 s.
    function secondAppui(maintenant) {
        if (Boutons.ecart(premierAppui, maintenant) < DELAI_DOUBLE) {
            premierAppui = null;
            return true;
        }
        premierAppui = maintenant;
        return false;
    }

    // État de départ (tests).
    function reinitialiser() {
        relachesRecus = false;
        dernierAppui = null;
        premierAppui = null;
        consommeA = null;
        maintien = null;
    }

    // Écran quitté : plus d'action en attente, les deux appuis repartent de zéro.
    // La suite d'un appui maintenu reste ignorée par l'écran suivant.
    function annuler() {
        premierAppui = null;
        if (maintien != null) {
            maintien.arreter();
        }
    }
}

// Minuteur de BACK maintenu.
class MaintienBack {

    var minuteur;
    var action;
    var fait;    // l'action a eu lieu pour l'appui en cours
    var faitA;   // System.getTimer() au moment de l'action

    function initialize() {
        minuteur = null;
        action = null;
        fait = false;
        faitA = null;
    }

    // Nouvel appui : l'appui maintenu précédent est terminé.
    function lancer(methode) {
        arreter();
        fait = false;
        faitA = null;
        action = methode;
        if (methode != null) {
            minuteur = new Timer.Timer();
            minuteur.start(method(:fin), Retour.MAINTIEN, false);
        }
    }

    function fin() {
        minuteur = null;
        var a = action;
        action = null;
        if (a != null) {
            fait = true;
            faitA = System.getTimer();
            Alertes.courte();
            a.invoke();
        }
    }

    function arreter() {
        if (minuteur != null) {
            minuteur.stop();
            minuteur = null;
        }
        action = null;
    }
}
