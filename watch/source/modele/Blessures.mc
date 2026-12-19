import Toybox.Lang;

// Chronos de blessure : lancés et arrêtés depuis le menu.
// À 1 min (Categories.DUREE_BLESSURE), la montre vibre et le chrono s'arrête
// seul (Match.terminerBlessures).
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

    // Position d'un chrono dans la liste (même objet), -1 s'il n'y est plus.
    function indexDe(blessure) {
        for (var i = 0; i < liste.size(); i += 1) {
            if (liste[i] == blessure) {
                return i;
            }
        }
        return -1;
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
