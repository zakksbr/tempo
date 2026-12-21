import Toybox.Graphics;
import Toybox.Lang;

// Police grasse et étroite de l'appli (Roboto Condensed Bold), à n'importe
// quelle taille. Polices gardées en mémoire : une seule création par taille.
module Polices {

    // Hauteur de ligne de Roboto pour une taille de 1.
    const HAUTEUR_LIGNE = 1.17;

    var creees = {};

    // taille : corps du texte, en pixels.
    function gras(taille) {
        var police = creees[taille];
        if (police == null) {
            police = creer(taille);
            creees[taille] = police;
        }
        return police;
    }

    // Plus grande police, sans dépasser taille, où le texte tient dans la largeur.
    function ajustee(dc, texte, taille, largeur) {
        var police = gras(taille);
        var l = dc.getTextWidthInPixels(texte, police);
        if (l <= largeur) {
            return police;
        }
        // taille paire : moins de polices différentes en mémoire
        var reduite = (taille * largeur / l).toNumber() / 2 * 2;
        return gras((reduite < 16) ? 16 : reduite);
    }

    // Selon la montre, :size est le corps du texte ou la hauteur de ligne :
    // la police est recréée plus grande si elle est plus petite que prévu.
    function creer(taille) {
        var police = null;
        if (Graphics has :getVectorFont) {
            police = Graphics.getVectorFont({:face => ["RobotoCondensedBold", "RobotoRegular"], :size => taille});
            if (police != null && Graphics.getFontHeight(police) < taille * 1.1) {
                police = Graphics.getVectorFont({:face => ["RobotoCondensedBold", "RobotoRegular"],
                    :size => (taille * HAUTEUR_LIGNE).toNumber()});
            }
        }
        return (police != null) ? police : policeSysteme(taille);
    }

    // Montre sans police vectorielle : police système la plus proche, en dessous.
    function policeSysteme(taille) {
        var polices = [[130, Graphics.FONT_NUMBER_THAI_HOT], [112, Graphics.FONT_NUMBER_HOT], [52, Graphics.FONT_LARGE],
            [45, Graphics.FONT_MEDIUM], [38, Graphics.FONT_SMALL], [30, Graphics.FONT_TINY]];
        for (var i = 0; i < polices.size(); i += 1) {
            if (taille >= polices[i][0]) {
                return polices[i][1];
            }
        }
        return Graphics.FONT_XTINY;
    }
}
