import Toybox.Lang;

// Détection des sprints (V1b) : au-dessus de 18 km/h (5 m/s).
// Mise à jour chaque seconde avec la vitesse et la distance de l'activité.
class Sprints {

    const SEUIL = 5.0;          // m/s, soit 18 km/h
    const DUREE_MINI = 1;       // secondes

    var liste;     // [{"debut", "duree", "dist", "vmax"}] (s, s, m, km/h)
    var enCours;   // {"debut", "dist0", "vmax"} ou null
    var derniereDistance;

    function initialize() {
        liste = [];
        enCours = null;
        derniereDistance = 0.0;
    }

    // vitesse en m/s, distance cumulée en m (null si inconnues).
    function mettreAJour(vitesse, distance, maintenant) {
        if (vitesse == null) {
            return;
        }
        var d = (distance == null) ? derniereDistance : distance.toFloat();
        derniereDistance = d;
        if (vitesse >= SEUIL) {
            if (enCours == null) {
                enCours = {"debut" => maintenant, "dist0" => d, "vmax" => vitesse.toFloat()};
            } else if (vitesse > enCours["vmax"]) {
                enCours["vmax"] = vitesse.toFloat();
            }
        } else {
            terminer(d, maintenant);
        }
    }

    // Fin du sprint en cours (vitesse sous le seuil ou fin de période).
    function terminer(distance, maintenant) {
        if (enCours == null) {
            return;
        }
        var duree = maintenant - enCours["debut"];
        if (duree >= DUREE_MINI) {
            var dist = distance - enCours["dist0"];
            liste.add({"debut" => enCours["debut"], "duree" => duree,
                "dist" => (dist < 0) ? 0 : dist.toNumber(),
                "vmax" => (enCours["vmax"] * 3.6).toNumber()});
        }
        enCours = null;
    }

    // Fin de période : le sprint en cours s'arrête là.
    function cloturer(maintenant) {
        terminer(derniereDistance, maintenant);
    }

    function nombre() {
        return liste.size();
    }
}
