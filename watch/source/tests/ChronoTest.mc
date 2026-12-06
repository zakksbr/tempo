import Toybox.Lang;
import Toybox.Test;

// Tests unitaires de la logique du match (BNF-11).
// VS Code : Monkey C: Run Tests. Ils ne sont pas inclus dans l'appli.

(:test)
function testChronoPremiereMiTemps(logger) {
    var p = new Periode(0, 0, 45);
    p.demarrer(1000);
    Test.assertEqual(p.chrono(1000 + 754), 754);
    Test.assertEqual(Format.chrono(p.chrono(1000 + 754)), "12:34");
    return true;
}

(:test)
function testChronoDeuxiemeMiTempsPartDe45(logger) {
    var p = new Periode(1, 45, 45);
    p.demarrer(5000);
    Test.assertEqual(Format.chrono(p.chrono(5000)), "45:00");
    return true;
}

(:test)
function testChronoNeSArretePasPendantUnArret(logger) {
    var p = new Periode(0, 0, 45);
    p.demarrer(0);
    p.arrets.basculer(100);
    Test.assertEqual(p.chrono(160), 160);
    Test.assertEqual(p.arrets.total(160), 60);
    return true;
}

(:test)
function testTempsAdditionnelArrondiALaMinuteSuperieure(logger) {
    var a = new Arrets();
    a.basculer(100);
    a.basculer(240);
    Test.assertEqual(a.total(300), 140);
    Test.assertEqual(a.tempsAdditionnel(300), 3);
    return true;
}

(:test)
function testAucunArretAucunTempsAdditionnel(logger) {
    Test.assertEqual(new Arrets().tempsAdditionnel(500), 0);
    return true;
}

(:test)
function testMinuteTexteEnTempsAdditionnel(logger) {
    var p = new Periode(0, 0, 45);
    p.demarrer(0);
    Test.assertEqual(p.minuteTexte(23 * 60 + 41), "24");
    Test.assertEqual(p.minuteTexte(46 * 60 + 12), "45+2");
    return true;
}

(:test)
function testExclusionFigeePendantLaMiTemps(logger) {
    var e = new Exclusions();
    e.ajouter(0, 7, 600, 0);
    e.mettreAJour(200, true);
    e.mettreAJour(500, false);
    e.mettreAJour(600, true);
    Test.assertEqual(e.liste[0]["restant"], 300);
    return true;
}

(:test)
function testFinDExclusion(logger) {
    var e = new Exclusions();
    e.ajouter(1, 4, 600, 0);
    var finies = e.mettreAJour(600, true);
    Test.assertEqual(finies.size(), 1);
    Test.assertEqual(e.liste.size(), 0);
    return true;
}

(:test)
function testSecondJaune(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterCarton("J", 0, 7, "A2", 11 * 60);
    Test.assertEqual(m.journal.minuteJaune(0, 7), "12");
    Test.assert(m.journal.minuteJaune(1, 7) == null);
    return true;
}

(:test)
function testAnnulerUnBlancSupprimeLExclusion(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterCarton("B", 1, 14, "A2", 60);
    Test.assertEqual(m.exclusions.liste.size(), 1);
    m.annulerDernier();
    Test.assertEqual(m.exclusions.liste.size(), 0);
    return true;
}

(:test)
function testRemplacementSansEffetSurLeScore(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterRemplacement(0, 7, 14, 10 * 60);
    Test.assertEqual(m.score(0), 0);
    var lignes = m.journal.decrire(m.journal.dernier(), m.equipes);
    Test.assertEqual(lignes[0], "11' CHGT 7 > 14");
    return true;
}

(:test)
function testScore(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterBut(0, 9, 100);
    m.ajouterBut(0, 9, 200);
    m.ajouterBut(1, 11, 300);
    Test.assertEqual(m.score(0), 2);
    Test.assertEqual(m.score(1), 1);
    return true;
}

(:test)
function testSauvegardeAllerRetour(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.periode().arrets.basculer(30);
    m.ajouterBut(1, 10, 50);
    var copie = Sauvegarde.depuisDict(Sauvegarde.versDict(m));
    Test.assertEqual(copie.etat, Etat.EN_JEU);
    Test.assertEqual(copie.score(1), 1);
    Test.assertEqual(copie.periode().arrets.total(90), 60);
    return true;
}

(:test)
function testBlessureAlerteUneSeuleFoisAUneMinute(logger) {
    var b = new Blessures();
    b.demarrer(0, 7, "12'", 1000);
    Test.assertEqual(b.aUneMinute(1059).size(), 0);
    Test.assertEqual(b.aUneMinute(1060).size(), 1);
    Test.assertEqual(b.aUneMinute(1090).size(), 0);
    Test.assertEqual(b.liste.size(), 1);
    return true;
}
