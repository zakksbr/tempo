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
class MainDelegate extends DelegueStartBack {

    function initialize() {
        DelegueStartBack.initialize();
    }

    function appuiStart() {
        var match = getApp().match;
        if (match.etat == Etat.AVANT) {
            Deroulement.lancerPeriode();
        } else if (match.etat == Etat.EN_JEU) {
            startEnJeu(match);
        } else if (match.etat == Etat.PAUSE) {
            startEnPause(match);
        } else if (match.etat == Etat.TAB) {
            startTirsAuBut(match.tab);
        } else if (match.issue == null) {
            getApp().enregistrerActivite();
        }
    }

    // En assistant : ni compteur d'arrêts ni temps additionnel.
    function startEnJeu(match) {
        if (match.assistant()) {
            return;
        }
        if (match.periode().taEnAttente()) {
            Deroulement.validerTempsAdditionnel();
        } else {
            Deroulement.basculerArret();
        }
    }

    // Chaque chrono se lance à la main : pause, fin de la pause (après
    // validation), puis coup d'envoi de la période suivante.
    function startEnPause(match) {
        if (match.attenteReprise()) {
            Deroulement.lancerPeriode();
        } else if (!match.pauseLancee()) {
            Deroulement.lancerPause();
        } else {
            Confirmer.demander((match.typePause() == 1) ? "Terminer la\nmi-temps ?" : "Terminer\nla pause ?",
                "Pause " + Format.court(match.dureePause(Time.now().value())), method(:surFinPause), false);
        }
    }

    function startTirsAuBut(tab) {
        if (tab.premier == null) {
            choisirPremier();
        } else if (tab.vainqueur() != null) {
            proposerFinTAB();
        }
    }

    function surFinPause(oui) {
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        if (oui) {
            Deroulement.terminerPause();
        }
    }

    function onPreviousPage() {
        var match = getApp().match;
        if (match.etat == Etat.TAB) {
            tir(true);
        } else if (match.etat == Etat.TERMINE) {
            Timeline.afficher(false);
        } else if (match.etat == Etat.PAUSE || (match.etat == Etat.EN_JEU && match.assistant())) {
            new SaisieRemplacement().demarrer(false);
        } else if (match.etat == Etat.EN_JEU) {
            if (match.periode().taEnAttente()) {
                ajusterTempsAdditionnel(1);
            } else {
                new SaisieBut().demarrer();
            }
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
            ajusterTempsAdditionnel(-1);
        } else if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE) {
            new SaisieCarton().demarrer();
        }
        return true;
    }

    function ajusterTempsAdditionnel(minutes) {
        getApp().match.periode().ajusterTempsAdditionnel(minutes);
        WatchUi.requestUpdate();
    }

    // Tirs au but : un appui par tir, marqué (UP) ou raté (DOWN).
    function tir(marque) {
        var tab = getApp().match.tab;
        if (tab.premier == null) {
            choisirPremier();
            return;
        }
        Deroulement.tirer(marque);
        if (tab.vainqueur() != null) {
            proposerFinTAB();
        }
    }

    function choisirPremier() {
        Choix.equipes("Qui tire en premier ?", getApp().match, method(:surPremier), false);
    }

    function surPremier(equipe) {
        Deroulement.choisirPremierTireur(equipe);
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
            Deroulement.terminerTirsAuBut();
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
    function appuiBack() {
        var match = getApp().match;
        if (match.etat == Etat.AVANT) {
            demanderSecondAppui("Encore BACK : accueil", method(:versAccueil));
        } else if (match.etat != Etat.TERMINE) {
            Timeline.afficher(false);
        } else if (match.issue == null) {
            demanderSecondAppui("Encore BACK : supprimer", method(:demanderSuppression));
        } else {
            System.exit();
        }
    }

    // Premier appui : rappel affiché ; second appui en moins de 3 s : action.
    function demanderSecondAppui(rappel, action) {
        if (Retour.secondAppui(System.getTimer())) {
            action.invoke();
            return;
        }
        getApp().match.definirMessage(rappel, Time.now().value());
        Alertes.courte();
        WatchUi.requestUpdate();
    }

    function demanderSuppression() {
        Confirmer.demander("Supprimer\nl'activité ?", "Elle ne sera pas enregistrée", method(:surSuppression), false);
    }

    // Avant le coup d'envoi : retour à l'accueil (matchs chargés, synchro, nouveau match).
    function versAccueil() {
        Accueil.afficher();
    }

    function actionBackMaintenu() {
        var match = getApp().match;
        if (match.etat == Etat.AVANT) {
            return method(:versAccueil);
        }
        if (match.etat == Etat.TERMINE && match.issue == null) {
            return method(:demanderSuppression);
        }
        return null;
    }

    function surSuppression(oui) {
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        if (oui) {
            getApp().supprimerActivite();
        }
    }
}
