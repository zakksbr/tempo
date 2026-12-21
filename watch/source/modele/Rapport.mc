import Toybox.Lang;

// Compte rendu d'un match terminé, envoyé au serveur (POST /api/montre/comptes-rendus)
// pour afficher la timeline et les données dans le dashboard.
// Format décrit dans server/src/timeline.js.
module Rapport {

    // mesures : distance et cardio de l'activité (Enregistrement.mesures).
    function construire(m, mesures, maintenant) {
        var periodes = [];
        for (var i = 0; i < m.periodes.size(); i += 1) {
            var p = m.periodes[i];
            periodes.add({
                "type" => p.type, "depart" => p.minuteDepart, "duree" => p.duree,
                "debut" => p.debut, "fin" => p.fin,
                "arrets" => p.arrets.cumul, "ta" => p.taAnnonce
            });
        }
        var tab = null;
        if (m.tab != null) {
            tab = {"premier" => m.tab.premier, "tirs" => m.tab.tirs};
        }
        var debut = (m.periodes.size() > 0) ? m.periodes[0].debut : maintenant;
        return {
            "v" => 1,
            "matchId" => m.idServeur,
            "debut" => debut,
            "equipes" => m.equipes,
            "couleurs" => m.couleurs,
            "categorie" => m.categorie,
            "competition" => m.competition,
            "role" => m.role,
            "duree" => m.dureePeriode(),
            "cartonBlanc" => m.cartonBlanc,
            "periodes" => periodes,
            "journal" => m.journal.liste,
            "tab" => tab,
            "sprints" => m.sprints.liste,
            "distance" => mesures["distance"],
            "fcMoyenne" => mesures["fcMoyenne"],
            "fcMax" => mesures["fcMax"],
            "issue" => m.issue
        };
    }
}
