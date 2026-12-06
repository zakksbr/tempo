import Toybox.Lang;

// Compteur d'arrêts d'une période : START le met en marche ou à l'arrêt.
// Il ne touche jamais au chrono principal ; il sert à proposer le temps additionnel.
class Arrets {

    var cumul;   // secondes d'arrêts terminés
    var debut;   // horodatage de l'arrêt en cours, null sinon

    function initialize() {
        cumul = 0;
        debut = null;
    }

    function enCours() {
        return debut != null;
    }

    function basculer(maintenant) {
        if (debut == null) {
            debut = maintenant;
        } else {
            finir(maintenant);
        }
    }

    function finir(maintenant) {
        if (debut != null) {
            cumul += maintenant - debut;
            debut = null;
        }
    }

    // Durée de l'arrêt en cours, en secondes.
    function enCoursDepuis(maintenant) {
        return (debut == null) ? 0 : maintenant - debut;
    }

    // Total des arrêts de la période, arrêt en cours compris.
    function total(maintenant) {
        return cumul + enCoursDepuis(maintenant);
    }

    // Temps additionnel suggéré : total arrondi à la minute supérieure.
    function tempsAdditionnel(maintenant) {
        return (total(maintenant) + 59) / 60;
    }
}
