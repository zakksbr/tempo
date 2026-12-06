import Toybox.Lang;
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
// L'écran tactile est ignoré pour éviter les fausses saisies sous la pluie :
// START n'est pris en compte que sur le vrai bouton, jamais sur un toucher
// de l'écran (voir Boutons).
class MainDelegate extends WatchUi.BehaviorDelegate {

    function initialize() {
        BehaviorDelegate.initialize();
    }

    // Vrai bouton START.
    function onKey(evenement) {
        if (Boutons.estStart(evenement)) {
            start();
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
        var app = getApp();
        var match = app.match;
        var maintenant = Time.now().value();
        if (match.etat == Etat.AVANT) {
            lancerPeriode();
            return;
        } else if (match.etat == Etat.PAUSE) {
            // Fin de la pause : uniquement après validation.
            Confirmer.demander("Lancer la\n" + Periode.libelleType(match.periodes.size()) + " ?",
                "Pause " + Format.court(match.dureePause(maintenant)), method(:surReprise), false);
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

    function surReprise(oui) {
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        if (oui) {
            lancerPeriode();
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

    // BACK : timeline pendant le match. Avant le match ou une fois l'activité
    // enregistrée, BACK quitte l'appli. Match terminé non enregistré :
    // proposition de supprimer l'activité.
    function onBack() {
        var match = getApp().match;
        if (match.etat == Etat.AVANT) {
            return false;
        }
        if (match.etat == Etat.TERMINE) {
            if (match.issue != null) {
                return false;
            }
            Confirmer.demander("Supprimer\nl'activité ?", "Elle ne sera pas enregistrée", method(:surSuppression), false);
            return true;
        }
        Timeline.afficher(false);
        return true;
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
