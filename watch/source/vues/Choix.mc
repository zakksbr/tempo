import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Liste native Garmin (Menu2) : élément choisi en gros entre deux traits,
// barre de défilement sur le bord. UP / DOWN défilent, START valide, BACK annule.

// Carré de couleur affiché devant un élément (équipes, cartons).
class CarreIcone extends WatchUi.Drawable {

    var couleur;

    function initialize(c) {
        Drawable.initialize({});
        couleur = c;
    }

    function draw(dc) {
        var cote = ((dc.getWidth() < dc.getHeight()) ? dc.getWidth() : dc.getHeight()) * 6 / 10;
        dc.setColor(couleur, couleur);
        dc.fillRectangle((dc.getWidth() - cote) / 2, (dc.getHeight() - cote) / 2, cote, cote);
    }
}

class ChoixDelegate extends WatchUi.Menu2InputDelegate {

    var rappel;

    function initialize(methode) {
        Menu2InputDelegate.initialize();
        rappel = methode;
    }

    function onSelect(element) {
        rappel.invoke(element.getId());
    }

    function onBack() {
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }
}

module Choix {

    // options : tableau de [identifiant, libellé, sous-libellé ou null, couleur ou null].
    // remplacer = true : remplace la vue courante, sinon s'empile dessus.
    function afficher(titre, options, rappel, remplacer) {
        var menu = new WatchUi.Menu2({:title => titre});
        for (var i = 0; i < options.size(); i += 1) {
            var o = options[i];
            if (o[3] != null) {
                menu.addItem(new WatchUi.IconMenuItem(o[1], o[2], o[0], new CarreIcone(o[3]), {}));
            } else {
                menu.addItem(new WatchUi.MenuItem(o[1], o[2], o[0], {}));
            }
        }
        if (remplacer) {
            WatchUi.switchToView(menu, new ChoixDelegate(rappel), WatchUi.SLIDE_IMMEDIATE);
        } else {
            WatchUi.pushView(menu, new ChoixDelegate(rappel), WatchUi.SLIDE_IMMEDIATE);
        }
    }

    // Les deux équipes, avec leur carré de couleur.
    function equipes(titre, match, rappel, remplacer) {
        afficher(titre, [
            [0, match.equipes[0], "Domicile", match.couleurs[0]],
            [1, match.equipes[1], "Extérieur", match.couleurs[1]]
        ], rappel, remplacer);
    }
}
