import Toybox.Lang;

// Listes de choix (équipe, carton, motif, réglages…), dessinées par Liste.
module Choix {

    // Étape d'une saisie : BACK maintenu ou deux appuis pour revenir.
    // options : tableau de [identifiant, libellé, sous-libellé ou null, couleur ou null].
    // remplacer = true : remplace la vue courante, sinon s'empile dessus.
    function afficher(titre, options, rappel, remplacer) {
        Liste.afficher(titre, options, 0, rappel, remplacer, true, false);
    }

    // Menu et réglages : BACK court suffit pour sortir.
    function menu(titre, options, rappel, remplacer) {
        Liste.afficher(titre, options, 0, rappel, remplacer, false, false);
    }

    // Les deux équipes, avec leur carré de couleur.
    function equipes(titre, match, rappel, remplacer) {
        afficher(titre, [
            [0, match.equipes[0], "Domicile", match.couleurs[0]],
            [1, match.equipes[1], "Extérieur", match.couleurs[1]]
        ], rappel, remplacer);
    }
}
