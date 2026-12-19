import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// Boutons de l'écran principal (maquette 01) :
//   START       arrêt / reprise du compteur d'arrêts, coup d'envoi, validation
//   UP          but            (temps additionnel proposé : +1 min)
//   DOWN        carton         (temps additionnel proposé : −1 min)
//   BACK        timeline
//   UP maintenu menu (avant le coup d'envoi : réglages du match)
// Mode assistant (maquette 09) : START coup d'envoi, UP remplacement, DOWN rien.
// Tirs au but (maquette 08) : UP marqué, DOWN raté.
// Pendant une pause : UP remplacement (noté à la minute de reprise).
// Match terminé : UP / DOWN timeline ; BACK maintenu 1,5 s ou deux appuis pour
// supprimer l'activité ; une fois l'activité enregistrée, BACK quitte l'appli.
// Avant le coup d'envoi : BACK maintenu 1,5 s ou deux appuis pour revenir à
// l'accueil (le GPS reste calé).
// L'écran tactile est ignoré pour éviter les fausses saisies sous la pluie :
// START n'est pris en compte que sur le vrai bouton, jamais sur un toucher
// de l'écran (voir Boutons).
class MainDelegate extends WatchUi.BehaviorDelegate {

    function initialize() {
        BehaviorDelegate.initialize();
    }

    // Vrai bouton START, ou BACK quand la montre l'envoie par onKey.
    function onKey(evenement) {
        if (Boutons.estStart(evenement)) {
            start();
            return true;
        }
        if (Retour.estBack(evenement)) {
            if (Retour.appuiCourt(false, System.getTimer())) {
                appuiBack();
            }
            return true;
        }
        return false;
    }

    // START arrivé sous forme de comportement : accepté sauf juste après un toucher.
    function onSelect() {
        if (!Boutons.toucherRecent()) {
            start();
        }
        return true;
    }

    function start() {
        // un même appui sur START ne compte qu'une fois (onKey puis onSelect)
        if (!Boutons.startAccepte(System.getTimer())) {
            return;
        }
        var app = getApp();
        var match = app.match;
        var maintenant = Time.now().value();
        if (match.etat == Etat.AVANT) {
            lancerPeriode();
            return;
        } else if (match.etat == Etat.PAUSE) {
            if (match.attenteReprise()) {
                // pause terminée : START donne le coup d'envoi, comme au début du match
                lancerPeriode();
            } else if (!match.pauseLancee()) {
                // fin de période : START lance le chrono de la mi-temps
                match.lancerPause(maintenant);
                Alertes.courte();
                app.sauvegarder();
                WatchUi.requestUpdate();
            } else {
                // fin de la pause : uniquement après validation ; la période
                // suivante ne démarre pas, elle attend son coup d'envoi
                Confirmer.demander((match.typePause() == 1) ? "Terminer la\nmi-temps ?" : "Terminer\nla pause ?",
                    "Pause " + Format.court(match.dureePause(maintenant)), method(:surFinPause), false);
            }
            return;
        } else if (match.etat == Etat.TAB) {
            if (match.tab.premier == null) {
                choisirPremier();
            } else if (match.tab.vainqueur() != null) {
                proposerFinTAB();
            }
            return;
        } else if (match.etat == Etat.EN_JEU) {
            // en assistant : ni compteur d'arrêts ni temps additionnel
            if (match.assistant()) {
                return;
            }
            var p = match.periode();
            if (p.taEnAttente()) {
                p.taAnnonce = p.taPropose;
            } else {
                p.arrets.basculer(maintenant);
            }
            Alertes.courte();
        } else if (match.etat == Etat.TERMINE && match.issue == null) {
            app.enregistrerActivite();
        }
        app.sauvegarder();
        WatchUi.requestUpdate();
    }

    function surFinPause(oui) {
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        if (oui) {
            var app = getApp();
            app.match.terminerPause(Time.now().value());
            Alertes.courte();
            app.sauvegarder();
            WatchUi.requestUpdate();
        }
    }

    function lancerPeriode() {
        var app = getApp();
        app.match.demarrerPeriode(Time.now().value());
        app.enregistrement.demarrer();
        Alertes.courte();
        app.sauvegarder();
        WatchUi.requestUpdate();
    }

    function onPreviousPage() {
        var match = getApp().match;
        if (match.etat == Etat.TAB) {
            tir(true);
        } else if (match.etat == Etat.TERMINE) {
            Timeline.afficher(false);
        } else if (match.etat == Etat.PAUSE) {
            new SaisieRemplacement().demarrer(false);
        } else if (match.assistant()) {
            if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE) {
                new SaisieRemplacement().demarrer(false);
            }
        } else if (match.etat == Etat.EN_JEU && match.periode().taEnAttente()) {
            match.periode().taPropose += 1;
            WatchUi.requestUpdate();
        } else if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE) {
            new SaisieBut().demarrer();
        }
        return true;
    }

    function onNextPage() {
        var match = getApp().match;
        if (match.etat == Etat.TAB) {
            tir(false);
        } else if (match.etat == Etat.TERMINE) {
            Timeline.afficher(false);
        } else if (match.assistant()) {
            return true;
        } else if (match.etat == Etat.EN_JEU && match.periode().taEnAttente()) {
            if (match.periode().taPropose > 0) {
                match.periode().taPropose -= 1;
            }
            WatchUi.requestUpdate();
        } else if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE) {
            new SaisieCarton().demarrer();
        }
        return true;
    }

    // Tirs au but : un appui par tir, marqué (UP) ou raté (DOWN).
    function tir(marque) {
        var app = getApp();
        var tab = app.match.tab;
        if (tab.premier == null) {
            choisirPremier();
            return;
        }
        tab.tirer(marque);
        Alertes.courte();
        app.sauvegarder();
        WatchUi.requestUpdate();
        if (tab.vainqueur() != null) {
            proposerFinTAB();
        }
    }

    function choisirPremier() {
        Choix.equipes("1er TIREUR", getApp().match, method(:surPremier), false);
    }

    function surPremier(equipe) {
        var app = getApp();
        app.match.tab.premier = equipe;
        app.sauvegarder();
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    // Maquette 08.3 : séance décidée. Croix : la séance continue.
    function proposerFinTAB() {
        var match = getApp().match;
        var tab = match.tab;
        Confirmer.demander(match.equipes[tab.vainqueur()] + " gagne\nFin de la séance ?",
            "t.a.b. " + tab.score(0).toString() + "-" + tab.score(1).toString(), method(:surFinTAB), false);
    }

    function surFinTAB(oui) {
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        if (oui) {
            var app = getApp();
            app.match.terminerTAB(Time.now().value());
            app.enregistrement.tour();
            app.enregistrement.pause();
            Alertes.courte();
            app.sauvegarder();
            WatchUi.requestUpdate();
        }
    }

    function onMenu() {
        var match = getApp().match;
        if (match.etat == Etat.AVANT) {
            new ReglagesMatch().ouvrir();
        } else if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE || match.etat == Etat.TAB) {
            new MenuPrincipal().ouvrir();
        }
        return true;
    }

    // BACK : timeline pendant le match (un appui).
    // Avant le coup d'envoi : retour à l'accueil ; match terminé non enregistré :
    // suppression de l'activité ; dans les deux cas, BACK maintenu 1,5 s ou deux
    // appuis (un seul appui affiche un rappel). Activité enregistrée ou
    // supprimée : BACK quitte l'appli.
    function onBack() {
        if (Retour.appuiCourt(false, System.getTimer())) {
            appuiBack();
        }
        return true;
    }

    function appuiBack() {
        var match = getApp().match;
        if (match.etat == Etat.AVANT) {
            if (Retour.secondAppui(System.getTimer())) {
                versAccueil();
            } else {
                match.definirMessage("Encore BACK : accueil", Time.now().value());
                Alertes.courte();
                WatchUi.requestUpdate();
            }
        } else if (match.etat == Etat.TERMINE && match.issue == null) {
            if (Retour.secondAppui(System.getTimer())) {
                demanderSuppression();
            } else {
                match.definirMessage("Encore BACK : supprimer", Time.now().value());
                Alertes.courte();
                WatchUi.requestUpdate();
            }
        } else if (match.etat == Etat.TERMINE) {
            System.exit();
        } else {
            Timeline.afficher(false);
        }
    }

    function demanderSuppression() {
        Confirmer.demander("Supprimer\nl'activité ?", "Elle ne sera pas enregistrée", method(:surSuppression), false);
    }

    // Avant le coup d'envoi : retour à l'accueil (matchs chargés, synchro, nouveau match).
    function versAccueil() {
        Accueil.afficher();
    }

    function onKeyPressed(evenement) {
        if (Retour.estBack(evenement)) {
            var match = getApp().match;
            if (match.etat == Etat.AVANT) {
                Retour.presse(method(:versAccueil));
            } else if (match.etat == Etat.TERMINE && match.issue == null) {
                Retour.presse(method(:demanderSuppression));
            } else {
                Retour.presse(null);
            }
        }
        return false;
    }

    function onKeyReleased(evenement) {
        if (Retour.estBack(evenement)) {
            if (!Retour.relache() && Retour.appuiCourt(true, System.getTimer())) {
                appuiBack();
            }
            return true;
        }
        return false;
    }

    function surSuppression(oui) {
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        if (oui) {
            getApp().supprimerActivite();
        }
    }

    function onTap(evenement) {
        Boutons.noterToucher();
        return true;
    }

    function onSwipe(evenement) {
        Boutons.noterToucher();
        return true;
    }

    function onHold(evenement) {
        Boutons.noterToucher();
        return true;
    }

    function onRelease(evenement) {
        Boutons.noterToucher();
        return true;
    }
}
