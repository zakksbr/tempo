import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

// Boutons de l'écran principal (maquette 01) :
//   START       arrêt / reprise du compteur d'arrêts, coup d'envoi, validation
//   UP          but            (temps additionnel proposé : +1 min)
//   DOWN        carton         (temps additionnel proposé : −1 min)
//   BACK        timeline
//   UP maintenu menu (avant le coup d'envoi : réglages du match)
// L'écran tactile est ignoré pour éviter les fausses saisies sous la pluie.
class MainDelegate extends WatchUi.BehaviorDelegate {

    function initialize() {
        BehaviorDelegate.initialize();
    }

    function onSelect() {
        var app = getApp();
        var match = app.match;
        var maintenant = Time.now().value();
        if (match.etat == Etat.AVANT || match.etat == Etat.PAUSE) {
            match.demarrerPeriode(maintenant);
            app.enregistrement.demarrer();
            Alertes.courte();
        } else if (match.etat == Etat.EN_JEU) {
            var p = match.periode();
            if (p.taEnAttente()) {
                p.taAnnonce = p.taPropose;
                Alertes.courte();
            } else {
                p.arrets.basculer(maintenant);
                Alertes.courte();
            }
        } else if (match.etat == Etat.TERMINE && match.issue == null) {
            app.enregistrerActivite();
        }
        app.sauvegarder();
        WatchUi.requestUpdate();
        return true;
    }

    function onPreviousPage() {
        var match = getApp().match;
        if (match.etat == Etat.EN_JEU && match.periode().taEnAttente()) {
            match.periode().taPropose += 1;
            WatchUi.requestUpdate();
        } else if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE) {
            new SaisieBut().demarrer();
        }
        return true;
    }

    function onNextPage() {
        var match = getApp().match;
        if (match.etat == Etat.EN_JEU && match.periode().taEnAttente()) {
            if (match.periode().taPropose > 0) {
                match.periode().taPropose -= 1;
            }
            WatchUi.requestUpdate();
        } else if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE) {
            new SaisieCarton().demarrer();
        }
        return true;
    }

    function onMenu() {
        var match = getApp().match;
        if (match.etat == Etat.AVANT) {
            new ReglagesMatch().ouvrir();
        } else if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE) {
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
        return true;
    }

    function onSwipe(evenement) {
        return true;
    }
}
