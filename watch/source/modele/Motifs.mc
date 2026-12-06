import Toybox.Lang;

// Motifs de sanction IFAB (Lois du Jeu 2026/27, Loi 12), en libellés courts
// pour tenir sur l'écran rond. Libellés complets : cahier des charges.
module Motifs {

    // Motif unique du carton blanc : contestation.
    const BLANC = "A2";
    // Motif d'un rouge pour second avertissement.
    const SECOND_JAUNE = "E11";

    function avertissements() {
        return [
            ["A1", "Retard reprise"],
            ["A2", "Désapprobation"],
            ["A3", "Sortie sans perm."],
            ["A4", "Distance"],
            ["A5", "Fautes répétées"],
            ["A6", "Antisportif"],
            ["A7", "Zone VAR"],
            ["A8", "Signe VAR"]
        ];
    }

    function exclusions() {
        return [
            ["E1", "Main, but évité"],
            ["E2", "Main involontaire"],
            ["E3", "Faute, but évité"],
            ["E4", "Faute grossière"],
            ["E5", "Morsure, crachat"],
            ["E6", "Brutalité"],
            ["E7", "Bouche couverte"],
            ["E8", "Propos injurieux"],
            ["E9", "Quitte le terrain"],
            ["E10", "Incite à quitter"],
            ["E11", "2e avertissement"],
            ["E12", "Salle vidéo"]
        ];
    }

    // Libellé court d'un code ("A2" -> "Désapprobation").
    function libelle(code) {
        var listes = [avertissements(), exclusions()];
        for (var l = 0; l < listes.size(); l += 1) {
            var liste = listes[l];
            for (var i = 0; i < liste.size(); i += 1) {
                if (liste[i][0].equals(code)) {
                    return liste[i][1];
                }
            }
        }
        return "";
    }
}
