import Toybox.Lang;

// Une période de jeu. Tous les horodatages sont en secondes (Time.now().value()).
// Le chrono affiché ne s'arrête jamais : seul le compteur d'arrêts se met en pause.
class Periode {

    var type;          // 0 = 1re mi-temps, 1 = 2e mi-temps, 2 et 3 = prolongations
    var minuteDepart;  // 0 en 1re mi-temps, 40 ou 45 en 2e, 90 et 105 en prolongation
    var duree;         // durée réglementaire, en minutes
    var debut;         // horodatage du coup d'envoi
    var fin;           // horodatage de la fin, null tant que la période dure
    var arrets;        // compteur d'arrêts (Arrets)
    var taPropose;     // temps additionnel proposé (minutes), null avant la fin réglementaire
    var taAnnonce;     // temps additionnel validé par l'arbitre (minutes), null sinon
    var alerte10;      // alertes déjà déclenchées pour cette période
    var alerteReg;
    var alerteTA;
    var rappels;       // nombre de tranches de 10 min déjà rappelées (Echeances.rappeler)

    function initialize(typePeriode, depart, dureeMinutes) {
        type = typePeriode;
        minuteDepart = depart;
        duree = dureeMinutes;
        debut = null;
        fin = null;
        arrets = new Arrets();
        taPropose = null;
        taAnnonce = null;
        alerte10 = false;
        alerteReg = false;
        alerteTA = false;
        rappels = 0;
    }

    function demarrer(maintenant) {
        debut = maintenant;
    }

    function terminer(maintenant) {
        arrets.finir(maintenant);
        fin = maintenant;
    }

    // Secondes écoulées depuis le coup d'envoi.
    function ecoule(maintenant) {
        if (debut == null) {
            return 0;
        }
        var reference = (fin != null) ? fin : maintenant;
        return reference - debut;
    }

    // Valeur du chrono affiché, en secondes : la 2e mi-temps part de 45:00.
    function chrono(maintenant) {
        return minuteDepart * 60 + ecoule(maintenant);
    }

    // Fin du temps réglementaire, en secondes de chrono (45:00, 90:00…).
    function finReglementaire() {
        return (minuteDepart + duree) * 60;
    }

    // Fin du temps additionnel annoncé, en secondes de chrono, ou null.
    function finTA() {
        if (taAnnonce == null) {
            return null;
        }
        return finReglementaire() + taAnnonce * 60;
    }

    // Temps additionnel en attente de validation.
    function taEnAttente() {
        return taPropose != null && taAnnonce == null;
    }

    function validerTempsAdditionnel() {
        taAnnonce = taPropose;
    }

    // Proposition corrigée par l'arbitre, jamais négative.
    function ajusterTempsAdditionnel(minutes) {
        taPropose += minutes;
        if (taPropose < 0) {
            taPropose = 0;
        }
    }

    // Minute de jeu au format feuille de match : "24", ou "45+2" en temps additionnel.
    function minuteTexte(maintenant) {
        var c = chrono(maintenant);
        var finReg = finReglementaire();
        if (c >= finReg) {
            return (minuteDepart + duree).toString() + "+" + ((c - finReg) / 60 + 1).toString();
        }
        return (c / 60 + 1).toString();
    }

    // Prolongation (pas d'alerte 10 min avant la fin).
    function prolongation() {
        return type >= 2;
    }

    function libelle() {
        return Periode.libelleCourt(type);
    }

    function libelleLong() {
        return Periode.libelleType(type);
    }

    static function libelleCourt(t) {
        var l = ["1re MT", "2e MT", "1re PROL.", "2e PROL."];
        return l[(t < 0 || t > 3) ? 0 : t];
    }

    static function libelleType(t) {
        var l = ["1re mi-temps", "2e mi-temps", "1re prolongation", "2e prolongation"];
        return l[(t < 0 || t > 3) ? 0 : t];
    }
}
