import Toybox.Lang;

// Exclusions temporaires (carton blanc) en cours.
// Le décompte continue pendant les arrêts de jeu, mais il est figé pendant
// la mi-temps et reprend au coup d'envoi suivant.
class Exclusions {

    var liste;         // {"eq", "num", "restant" (secondes)}
    var derniereMaj;   // horodatage de la dernière mise à jour

    function initialize() {
        liste = [];
        derniereMaj = null;
    }

    function ajouter(equipe, numero, duree, maintenant) {
        liste.add({"eq" => equipe, "num" => numero, "restant" => duree});
        if (derniereMaj == null) {
            derniereMaj = maintenant;
        }
    }

    // Décompte le temps écoulé si le jeu est en cours.
    // Renvoie les exclusions qui viennent de se terminer.
    function mettreAJour(maintenant, enJeu) {
        var finies = [];
        if (derniereMaj != null && enJeu) {
            var delta = maintenant - derniereMaj;
            var restantes = [];
            for (var i = 0; i < liste.size(); i += 1) {
                var e = liste[i];
                e["restant"] = e["restant"] - delta;
                if (e["restant"] <= 0) {
                    finies.add(e);
                } else {
                    restantes.add(e);
                }
            }
            liste = restantes;
        }
        derniereMaj = maintenant;
        return finies;
    }

    // Retire l'exclusion d'un joueur (annulation du carton blanc).
    function retirer(equipe, numero) {
        var restantes = [];
        var retiree = false;
        for (var i = 0; i < liste.size(); i += 1) {
            var e = liste[i];
            if (!retiree && e["eq"] == equipe && e["num"] == numero) {
                retiree = true;
            } else {
                restantes.add(e);
            }
        }
        liste = restantes;
    }
}
