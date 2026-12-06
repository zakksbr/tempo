import Toybox.Lang;

// Mise en forme des durées.
module Format {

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
}
