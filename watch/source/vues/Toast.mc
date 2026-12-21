import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Écran de confirmation d'une saisie (maquettes 03.5 et 04.3) :
// affiché 2 s puis retour automatique à l'écran principal.
class ToastView extends WatchUi.View {

    var titre;
    var detail;
    var carte;     // couleur du carton à dessiner, ou null
    var minuteur;

    function initialize(texteTitre, texteDetail, couleurCarte) {
        View.initialize();
        titre = texteTitre;
        detail = texteDetail;
        carte = couleurCarte;
    }

    function onShow() {
        minuteur = new Timer.Timer();
        minuteur.start(method(:fermer), 2000, false);
    }

    function onHide() {
        if (minuteur != null) {
            minuteur.stop();
            minuteur = null;
        }
    }

    function fermer() {
        minuteur = null;
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    function onUpdate(dc) {
        Dessin.fond(dc);
        var y = 180;
        if (carte != null) {
            dc.setColor(carte, carte);
            dc.fillRoundedRectangle(dc.getWidth() / 2 - 42, 44, 84, 116, 8);
            y = 215;
        }
        Dessin.ligneLarge(dc, y, 68, titre, Graphics.COLOR_WHITE);
        if (detail != null) {
            Dessin.ligneLarge(dc, y + 58, 34, detail, Couleurs.GRIS);
        }
    }
}

// N'importe quel bouton ferme la confirmation tout de suite.
class ToastDelegate extends WatchUi.BehaviorDelegate {

    function initialize() {
        BehaviorDelegate.initialize();
    }

    // Le START qui a validé la saisie ne ferme pas la confirmation (voir Boutons.startAccepte).
    function onSelect() {
        if (Boutons.startAccepte(System.getTimer())) {
            WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        }
        return true;
    }

    function onBack() {
        Retour.consommer(System.getTimer());
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        return true;
    }

    function onTap(evenement) {
        return true;
    }
}

module Toast {

    // Remplace la vue courante (fin d'un flux de saisie).
    function afficher(titre, detail, carte) {
        Alertes.courte();
        WatchUi.switchToView(new ToastView(titre, detail, carte), new ToastDelegate(), WatchUi.SLIDE_IMMEDIATE);
    }
}
