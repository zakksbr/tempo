import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Timeline du match (maquette 05.3) : tous les événements par minute,
// le plus récent en bas. Ouverte avec BACK ou depuis le menu.
class TimelineDelegate extends WatchUi.Menu2InputDelegate {

    var ouvertA;   // System.getTimer() à l'ouverture

    function initialize() {
        Menu2InputDelegate.initialize();
        ouvertA = System.getTimer();
    }

    function onSelect(element) {
    }

    // La fin de l'appui sur BACK qui a ouvert la timeline ne la referme pas.
    function onBack() {
        var maintenant = System.getTimer();
        if (Boutons.ecart(ouvertA, maintenant) < 500) {
            return;
        }
        Retour.consommer(maintenant);
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }
}

module Timeline {

    // remplacer = true depuis le menu, false depuis l'écran principal.
    function afficher(remplacer) {
        afficherMatch(getApp().match, remplacer);
    }

    // Timeline d'un match donné (match en cours ou match précédent).
    function afficherMatch(match, remplacer) {
        var liste = match.journal.liste;
        var dernier = (liste.size() == 0) ? 0 : liste.size() - 1;
        var menu = new WatchUi.Menu2({:title => "TIMELINE", :focus => dernier});
        if (liste.size() == 0) {
            menu.addItem(new WatchUi.MenuItem("Aucun événement", null, "vide", {}));
        }
        for (var i = 0; i < liste.size(); i += 1) {
            var lignes = match.journal.decrire(liste[i], match.equipes);
            menu.addItem(new WatchUi.MenuItem(lignes[0], lignes[1], i, {}));
        }
        if (remplacer) {
            WatchUi.switchToView(menu, new TimelineDelegate(), WatchUi.SLIDE_IMMEDIATE);
        } else {
            WatchUi.pushView(menu, new TimelineDelegate(), WatchUi.SLIDE_IMMEDIATE);
        }
    }
}
