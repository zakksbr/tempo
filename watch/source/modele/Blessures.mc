import Toybox.Lang;

// Chronos de blessure : lancés et arrêtés depuis le menu.
// À 1 min, la montre vibre et le chrono disparaît de l'écran (Match.terminerBlessures).
class Blessures {

    const DUREE_ALERTE = 60;

    var liste;   // {"eq", "num", "debut", "min", "alerte"}

    function initialize() {
        liste = [];
    }

    function demarrer(equipe, numero, minute, maintenant) {
        liste.add({"eq" => equipe, "num" => numero, "debut" => maintenant, "min" => minute, "alerte" => false});
    }

    // Chronos qui viennent d'atteindre 1 min (une seule fois chacun).
    function aUneMinute(maintenant) {
        var atteints = [];
        for (var i = 0; i < liste.size(); i += 1) {
            var b = liste[i];
            if (b["alerte"] != true && duree(b, maintenant) >= DUREE_ALERTE) {
                b["alerte"] = true;
                atteints.add(b);
            }
        }
        return atteints;
    }

    function duree(blessure, maintenant) {
        return maintenant - blessure["debut"];
    }

    // Arrête le chrono n° index et le renvoie, avec sa durée.
    function arreter(index, maintenant) {
        var b = liste[index];
        var restantes = [];
        for (var i = 0; i < liste.size(); i += 1) {
            if (i != index) {
                restantes.add(liste[i]);
            }
        }
        liste = restantes;
        b["duree"] = duree(b, maintenant);
        return b;
    }
}
