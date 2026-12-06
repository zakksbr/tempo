import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Liste des numéros de 1 à 99 qui défile en boucle (maquette 03.3).
class NumeroFactory extends WatchUi.PickerFactory {

    function initialize() {
        PickerFactory.initialize();
    }

    function getSize() {
        return 99;
    }

    function getValue(index) {
        return index + 1;
    }

    function getDrawable(index, selectionne) {
        return new WatchUi.Text({
            :text => (index + 1).toString(),
            :color => selectionne ? Graphics.COLOR_WHITE : Graphics.COLOR_LT_GRAY,
            :font => Graphics.FONT_NUMBER_HOT,
            :locX => WatchUi.LAYOUT_HALIGN_CENTER,
            :locY => WatchUi.LAYOUT_VALIGN_CENTER
        });
    }
}

class NumeroDelegate extends WatchUi.PickerDelegate {

    var rappel;

    function initialize(methode) {
        PickerDelegate.initialize();
        rappel = methode;
    }

    function onAccept(valeurs) {
        rappel.invoke(valeurs[0]);
        return true;
    }

    function onCancel() {
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        return true;
    }
}

module NumeroPicker {

    // Remplace la vue courante par la liste des numéros ; rappel(numéro).
    function afficher(titre, rappel) {
        var texteTitre = new WatchUi.Text({
            :text => titre,
            :color => Couleurs.GRIS,
            :font => Graphics.FONT_XTINY,
            :locX => WatchUi.LAYOUT_HALIGN_CENTER,
            :locY => WatchUi.LAYOUT_VALIGN_BOTTOM
        });
        var picker = new WatchUi.Picker({
            :title => texteTitre,
            :pattern => [new NumeroFactory()],
            :defaults => [0]
        });
        WatchUi.switchToView(picker, new NumeroDelegate(rappel), WatchUi.SLIDE_IMMEDIATE);
    }
}
