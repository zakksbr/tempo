import Toybox.Lang;

// Raccourcis partagés par les tests.

// Fin de période, vers la suite prévue par le règlement.
function finirPeriode(match, maintenant) {
    match.terminerPeriodeVers(maintenant, match.etatSuivant());
}

// État de départ du bouton BACK.
function oublierLesAppuis() {
    Retour.relachesRecus = false;
    Retour.dernierAppui = null;
    Retour.premierAppui = null;
    Retour.consommeA = null;
    Retour.maintien = null;
}
