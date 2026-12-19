import Toybox.Lang;
import Toybox.Time;
import Toybox.Time.Gregorian;

// Mise en forme des durées et des noms d'équipe.
module Format {

    const LONGUEUR_NOM = 6;   // noms d'équipe : abréviations de 6 caractères au plus

    // Nom d'équipe affiché sur la montre : majuscules, 6 caractères au plus.
    function abreviation(nom, defaut) {
        var texte = (nom == null) ? "" : nom.toString().toUpper();
        if (texte.length() > LONGUEUR_NOM) {
            texte = texte.substring(0, LONGUEUR_NOM);
        }
        return (texte.length() == 0) ? defaut : texte;
    }

    // Secondes -> "mm:ss". Les minutes peuvent dépasser 99 (prolongations).
    function chrono(secondes) {
        if (secondes == null || secondes < 0) {
            secondes = 0;
        }
        var m = secondes / 60;
        var s = secondes % 60;
        return m.format("%02d") + ":" + s.format("%02d");
    }

    // Secondes -> "m:ss", plus court, pour les exclusions et blessures.
    function court(secondes) {
        if (secondes == null || secondes < 0) {
            secondes = 0;
        }
        return (secondes / 60).toString() + ":" + (secondes % 60).format("%02d");
    }

    // Horodatage (secondes) -> "19/12 15:30".
    function dateCourte(secondes) {
        if (secondes == null) {
            return null;
        }
        var d = Gregorian.info(new Time.Moment(secondes), Time.FORMAT_SHORT);
        return d.day.format("%02d") + "/" + d.month.format("%02d") + " "
            + d.hour.format("%02d") + ":" + d.min.format("%02d");
    }
}
