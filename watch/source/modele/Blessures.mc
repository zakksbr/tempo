import Toybox.Lang;

// Chronos de blessure : lancés et arrêtés depuis le menu.
class Blessures {

    var liste;   // {"eq", "num", "debut", "min"}

    function initialize() {
        liste = [];
    }

    function demarrer(equipe, numero, minute, maintenant) {
        liste.add({"eq" => equipe, "num" => numero, "debut" => maintenant, "min" => minute});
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
