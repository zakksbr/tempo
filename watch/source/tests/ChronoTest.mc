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
    m.ajouterCarton("J", 0, 7, "A2", m.minuteTexte(11 * 60), 11 * 60);
    Test.assertEqual(m.journal.minuteJaune(0, 7), "12");
    Test.assert(m.journal.minuteJaune(1, 7) == null);
    return true;
}

(:test)
function testAnnulerUnBlancSupprimeLExclusion(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterCarton("B", 1, 14, "A2", m.minuteTexte(60), 60);
    Test.assertEqual(m.exclusions.liste.size(), 1);
    m.annulerDernier();
    Test.assertEqual(m.exclusions.liste.size(), 0);
    return true;
}

(:test)
function testRemplacementSansEffetSurLeScore(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterRemplacement(0, 7, 14, m.minuteTexte(10 * 60), 10 * 60);
    Test.assertEqual(m.score(0), 0);
    var lignes = m.journal.decrire(m.journal.dernier(), m.equipes);
    Test.assertEqual(lignes[0], "11' CHGT 7 > 14");
    return true;
}

(:test)
function testScore(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterBut(0, 9, m.minuteTexte(100), 100);
    m.ajouterBut(0, 9, m.minuteTexte(200), 200);
    m.ajouterBut(1, 11, m.minuteTexte(300), 300);
    Test.assertEqual(m.score(0), 2);
    Test.assertEqual(m.score(1), 1);
    return true;
}

(:test)
function testSauvegardeAllerRetour(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.periode().arrets.basculer(30);
    m.ajouterBut(1, 10, m.minuteTexte(50), 50);
    var copie = Serialisation.depuisDict(Serialisation.versDict(m));
    Test.assertEqual(copie.etat, Etat.EN_JEU);
    Test.assertEqual(copie.score(1), 1);
    Test.assertEqual(copie.periode().arrets.total(90), 60);
    return true;
}

(:test)
function testBlessureSArreteSeuleAUneMinute(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.demarrerBlessure(0, 7, 1000);
    Test.assertEqual(m.terminerBlessures(1059).size(), 0);
    Test.assertEqual(m.terminerBlessures(1060).size(), 1);
    Test.assertEqual(m.terminerBlessures(1090).size(), 0);
    Test.assertEqual(m.blessures.liste.size(), 0);
    return true;
}

// ---- V1b : prolongations, tirs au but, sprints ----

(:test)
function testCoupeProlongationsPuisTirsAuBut(logger) {
    var m = new Match();
    m.competition = Categories.COUPE_PROL;
    m.demarrerPeriode(0);
    m.terminerPeriode(2700);
    Test.assertEqual(m.etat, Etat.PAUSE);
    m.demarrerPeriode(3600);
    m.terminerPeriode(6300);
    Test.assertEqual(m.etat, Etat.PAUSE);
    Test.assertEqual(m.typePause(), 2);
    Test.assertEqual(m.prochainDepart(), 90);
    m.demarrerPeriode(6600);
    Test.assertEqual(m.periode().duree, 15);
    Test.assertEqual(Format.chrono(m.periode().chrono(6600)), "90:00");
    Test.assertEqual(m.periode().libelle(), "1re PROL.");
    m.terminerPeriode(7500);
    Test.assertEqual(m.typePause(), 3);
    Test.assertEqual(m.prochainDepart(), 105);
    m.demarrerPeriode(7800);
    Test.assertEqual(m.periode().minuteTexte(7800 + 16 * 60), "120+2");
    m.terminerPeriode(8700);
    Test.assertEqual(m.etat, Etat.TAB);
    Test.assert(m.tab != null);
    return true;
}

(:test)
function testCoupeSansEgaliteFinDuMatch(logger) {
    var m = new Match();
    m.competition = Categories.COUPE_TAB;
    m.demarrerPeriode(0);
    m.terminerPeriode(2700);
    m.demarrerPeriode(3600);
    m.ajouterBut(1, 9, m.minuteTexte(4000), 4000);
    m.terminerPeriode(6300);
    Test.assertEqual(m.etat, Etat.TERMINE);
    return true;
}

(:test)
function testChampionnatEgaliteFinDuMatch(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.terminerPeriode(2700);
    m.demarrerPeriode(3600);
    m.terminerPeriode(6300);
    Test.assertEqual(m.etat, Etat.TERMINE);
    return true;
}

(:test)
function testTirsAuButVainqueurAvantLaFinDeLaSerie(logger) {
    var t = new TirsAuBut();
    t.premier = 0;
    t.tirer(true);  t.tirer(false);
    t.tirer(true);  t.tirer(false);
    t.tirer(true);
    Test.assertEqual(t.equipeAuTir(), 1);
    Test.assert(t.vainqueur() == null);
    t.tirer(false);
    Test.assertEqual(t.vainqueur(), 0);
    Test.assertEqual(t.score(0), 3);
    return true;
}

(:test)
function testTirsAuButMortSubite(logger) {
    var t = new TirsAuBut();
    t.premier = 1;
    for (var i = 0; i < 10; i += 1) {
        t.tirer(true);
    }
    Test.assert(t.vainqueur() == null);
    t.tirer(true);
    Test.assert(t.vainqueur() == null);
    t.tirer(false);
    Test.assertEqual(t.vainqueur(), 1);
    t.annulerDernier();
    Test.assert(t.vainqueur() == null);
    return true;
}

(:test)
function testSprintAuDessusDe18KmH(logger) {
    var s = new Sprints();
    s.mettreAJour(6.0, 100.0, 10);
    s.mettreAJour(6.5, 106.0, 11);
    s.mettreAJour(3.0, 112.0, 12);
    Test.assertEqual(s.nombre(), 1);
    Test.assertEqual(s.liste[0]["duree"], 2);
    Test.assertEqual(s.liste[0]["dist"], 12);
    Test.assertEqual(s.liste[0]["vmax"], 23);
    // trop court : ignoré
    s.mettreAJour(5.5, 120.0, 20);
    s.mettreAJour(2.0, 121.0, 20);
    Test.assertEqual(s.nombre(), 1);
    return true;
}

(:test)
function testSauvegardeTirsAuButEtReglages(logger) {
    var m = new Match();
    m.competition = Categories.COUPE_TAB;
    m.role = Categories.CENTRAL;
    m.demarrerPeriode(0);
    m.terminerPeriode(2700);
    m.demarrerPeriode(3600);
    m.terminerPeriode(6300);
    m.tab.premier = 0;
    m.tab.tirer(true);
    var copie = Serialisation.depuisDict(Serialisation.versDict(m));
    Test.assertEqual(copie.etat, Etat.TAB);
    Test.assertEqual(copie.competition, Categories.COUPE_TAB);
    Test.assertEqual(copie.tab.score(0), 1);
    Test.assertEqual(copie.tab.equipeAuTir(), 1);
    return true;
}
