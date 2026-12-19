import Toybox.Lang;

// Paramètres propres à chaque catégorie (index = réglage "categorie"),
// type de compétition et rôle de l'arbitre.
module Categories {

    const DUREE_MI_TEMPS = 15;       // minutes, toutes catégories
    const DUREE_PROLONGATION = 15;   // minutes (V1b)
    const DUREE_EXCLUSION = 600;     // secondes, carton blanc
    const DUREE_BLESSURE = 60;       // secondes : le chrono de blessure s'arrête seul à 1 min
    const TAB_SERIE = 5;             // tirs au but par équipe avant la mort subite

    // Réglage "competition" (V1b) : que faire après la 2e période à égalité.
    const CHAMPIONNAT = 0;   // fin du match
    const COUPE_PROL = 1;    // prolongations, puis tirs au but
    const COUPE_TAB = 2;     // tirs au but directement

    // Réglage "role" (V1b).
    const CENTRAL = 0;
    const ASSISTANT = 1;

    function libelleCompetition(index) {
        var l = ["Championnat", "Coupe · prol.", "Coupe · t.a.b."];
        if (index == null || index < 0 || index >= l.size()) {
            return l[0];
        }
        return l[index];
    }

    function libelleRole(index) {
        return (index == ASSISTANT) ? "Assistant" : "Central";
    }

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
