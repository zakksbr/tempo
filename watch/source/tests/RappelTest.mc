import Toybox.Lang;
import Toybox.Test;

// Tests du rappel de concentration toutes les 10 min.

// Instants (s) où le rappel se déclenche entre le coup d'envoi (0) et fin.
function instantsDesRappels(match, fin) {
    var instants = [];
    for (var t = 1; t <= fin; t += 1) {
        if (!Echeances.verifier(match, t) && Echeances.rappeler(match, t)) {
            instants.add(t);
        }
    }
    return instants;
}

(:test)
function testRappelToutesLesDixMinutesPuisPlusRienAvantLaFin(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    Test.assertEqual(instantsDesRappels(m, 2820).toString(), [600, 1200, 1800].toString());
    // 2 x 40 min : l'alerte de fin de période tombe à la 30e
    m = new Match();
    m.categorie = 0;
    m.demarrerPeriode(0);
    Test.assertEqual(instantsDesRappels(m, 2400).toString(), [600, 1200].toString());
    return true;
}

(:test)
function testRappelAttendLaRepriseDuJeu(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.periode().arrets.basculer(590);
    Test.assert(!Echeances.rappeler(m, 600));
    m.periode().arrets.basculer(640);
    Test.assert(Echeances.rappeler(m, 640));
    Test.assert(!Echeances.rappeler(m, 641));
    m.demarrerBlessure(0, 9, 1190);
    Test.assert(!Echeances.rappeler(m, 1200));
    return true;
}

(:test)
function testRappelApresLaFinDUneExclusion(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterCarton("B", 0, 7, "A2", "1", 0);
    // exclusion finie à 600, son message reste 5 s
    Test.assertEqual(instantsDesRappels(m, 700).toString(), [605].toString());
    return true;
}

(:test)
function testPasDeRappelEnAssistantNiEnProlongationNiEnPause(logger) {
    var m = new Match();
    m.role = Categories.ASSISTANT;
    m.demarrerPeriode(0);
    Test.assertEqual(instantsDesRappels(m, 2700).size(), 0);
    m = new Match();
    m.periodes = [new Periode(0, 0, 45), new Periode(1, 45, 45)];
    m.demarrerPeriode(0);
    Test.assertEqual(instantsDesRappels(m, 900).size(), 0);
    m.terminerPeriodeVers(900, Etat.PAUSE);
    Test.assert(!Echeances.rappeler(m, 1500));
    return true;
}

(:test)
function testRappelsGardesDansLaSauvegarde(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    Test.assert(Echeances.rappeler(m, 600));
    var d = Serialisation.versDict(m);
    Test.assertEqual(Serialisation.depuisDict(d).periode().rappels, 1);
    // sauvegarde d'une version précédente
    d["periodes"][0].remove("rap");
    Test.assertEqual(Serialisation.depuisDict(d).periode().rappels, 0);
    return true;
}
