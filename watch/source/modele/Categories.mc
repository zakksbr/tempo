import Toybox.Lang;

// Paramètres propres à chaque catégorie (index = réglage "categorie").
module Categories {

    const DUREE_MI_TEMPS = 15;       // minutes, toutes catégories
    const DUREE_PROLONGATION = 15;   // minutes (V1b)
    const DUREE_EXCLUSION = 600;     // secondes, carton blanc

    function libelle(index) {
        var l = ["U15 et moins", "U17", "U19", "Seniors"];
        if (index == null || index < 0 || index >= l.size()) {
            return l[1];
        }
        return l[index];
    }

    // Durée d'une période en minutes : 40 pour les U15 et en dessous, 45 au-dessus.
    function dureePeriode(index) {
        return (index == 0) ? 40 : 45;
    }
}
