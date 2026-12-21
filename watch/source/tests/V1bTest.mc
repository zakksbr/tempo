import Toybox.Lang;
import Toybox.Test;

// Tests unitaires de la V1b : prolongations, tirs au but, mode assistant, sprints.
// VS Code : Monkey C: Run Tests. Ils ne sont pas inclus dans l'appli.

// Match jusqu'à la fin de la 2e période, sans but.
function matchJusquALaFinDuTempsReglementaire(competition, role) {
    var m = new Match();
    m.competition = competition;
    m.role = role;
    m.demarrerPeriode(0);
    m.terminerPeriode(2700);
    m.demarrerPeriode(3600);
    return m;
}

// ---- Prolongations ----

(:test)
function testDepartsDesProlongationsEnU15(logger) {
    var m = new Match();
    m.categorie = 0;
    m.competition = Categories.COUPE_PROL;
    Test.assertEqual(m.prochainDepart(), 0);
    m.demarrerPeriode(0);
    m.terminerPeriode(2400);
    Test.assertEqual(m.prochainDepart(), 40);
    m.demarrerPeriode(3300);
    m.terminerPeriode(5700);
    Test.assertEqual(m.prochainDepart(), 80);
    Test.assertEqual(m.prochaineDuree(), 15);
    m.demarrerPeriode(6000);
    m.terminerPeriode(6900);
    Test.assertEqual(m.prochainDepart(), 95);
    return true;
}

(:test)
function testLibellesDesPeriodes(logger) {
    Test.assertEqual(Periode.libelleCourt(0), "1re MT");
    Test.assertEqual(Periode.libelleCourt(1), "2e MT");
    Test.assertEqual(Periode.libelleCourt(2), "1re PROL.");
    Test.assertEqual(Periode.libelleCourt(3), "2e PROL.");
    Test.assertEqual(Periode.libelleType(2), "1re prolongation");
    var mt = new Periode(1, 45, 45);
    var prol = new Periode(2, 90, 15);
    Test.assert(!mt.prolongation());
    Test.assert(prol.prolongation());
    return true;
}

(:test)
function testMinuteTextePendantLesPauses(logger) {
    var m = matchJusquALaFinDuTempsReglementaire(Categories.COUPE_PROL, Categories.CENTRAL);
    m.terminerPeriode(6300);
    Test.assertEqual(m.minuteTexte(6400), "90");
    m.demarrerPeriode(6600);
    m.terminerPeriode(7500);
    Test.assertEqual(m.minuteTexte(7600), "105");
    return true;
}

(:test)
function testFinDuTempsReglementaireSansEgaliteEnCoupeProl(logger) {
    var m = matchJusquALaFinDuTempsReglementaire(Categories.COUPE_PROL, Categories.CENTRAL);
    m.ajouterBut(0, 9, m.minuteTexte(4000), 4000);
    Test.assertEqual(m.etatSuivant(), Etat.TERMINE);
    return true;
}

(:test)
function testButEnProlongationEviteLesTirsAuBut(logger) {
    var m = matchJusquALaFinDuTempsReglementaire(Categories.COUPE_PROL, Categories.CENTRAL);
    m.terminerPeriode(6300);
    m.demarrerPeriode(6600);
    m.ajouterBut(1, 11, m.minuteTexte(6900), 6900);
    m.terminerPeriode(7500);
    m.demarrerPeriode(7800);
    m.terminerPeriode(8700);
    Test.assertEqual(m.etat, Etat.TERMINE);
    Test.assert(m.tab == null);
    return true;
}

(:test)
function testCoupeTabEgaliteVaAuxTirsAuBut(logger) {
    var m = matchJusquALaFinDuTempsReglementaire(Categories.COUPE_TAB, Categories.CENTRAL);
    Test.assertEqual(m.etatSuivant(), Etat.TAB);
    m.terminerPeriode(6300);
    Test.assertEqual(m.minuteTexte(6400), "TAB");
    return true;
}

// ---- Mode assistant ----

(:test)
function testAssistantPasDeTirsAuBut(logger) {
    var m = matchJusquALaFinDuTempsReglementaire(Categories.COUPE_TAB, Categories.ASSISTANT);
    Test.assert(m.assistant());
    Test.assertEqual(m.etatSuivant(), Etat.TERMINE);
    return true;
}

(:test)
function testAssistantProlongationsPossibles(logger) {
    var m = matchJusquALaFinDuTempsReglementaire(Categories.COUPE_PROL, Categories.ASSISTANT);
    Test.assertEqual(m.etatSuivant(), Etat.PAUSE);
    m.terminerPeriodeVers(6300, Etat.TERMINE);
    Test.assertEqual(m.etat, Etat.TERMINE);
    return true;
}

(:test)
function testDernierRemplacement(logger) {
    var m = new Match();
    m.role = Categories.ASSISTANT;
    m.demarrerPeriode(0);
    Test.assert(m.dernierRemplacement() == null);
    m.ajouterRemplacement(0, 7, 14, m.minuteTexte(600), 600);
    m.ajouterRemplacement(1, 10, 17, m.minuteTexte(900), 900);
    Test.assertEqual(m.dernierRemplacement()["entrant"], 17);
    Test.assertEqual(m.journal.nombre("remplacement"), 2);
    return true;
}

// ---- Tirs au but ----

(:test)
function testTirsAuButAlternance(logger) {
    var t = new TirsAuBut();
    Test.assert(t.equipeAuTir() == null);
    t.premier = 1;
    Test.assertEqual(t.equipeAuTir(), 1);
    t.tirer(true);
    Test.assertEqual(t.equipeAuTir(), 0);
    t.tirer(false);
    Test.assertEqual(t.equipeAuTir(), 1);
    Test.assertEqual(t.resultats(1).size(), 1);
    Test.assertEqual(t.resultats(0)[0], false);
    return true;
}

(:test)
function testTirsAuButRestants(logger) {
    var t = new TirsAuBut();
    t.premier = 0;
    Test.assertEqual(t.restants(0), 5);
    t.tirer(true);
    Test.assertEqual(t.restants(0), 4);
    Test.assertEqual(t.restants(1), 5);
    return true;
}

(:test)
function testTirsAuButCinqPartoutPasDeVainqueur(logger) {
    var t = new TirsAuBut();
    t.premier = 0;
    for (var i = 0; i < 10; i += 1) {
        t.tirer(i % 4 != 0);
    }
    // équipe 0 (i pair) : raté, marqué, raté, marqué, raté = 2
    // équipe 1 (i impair) : tous marqués = 5
    Test.assertEqual(t.score(0), 2);
    Test.assertEqual(t.score(1), 5);
    Test.assertEqual(t.vainqueur(), 1);
    return true;
}

(:test)
function testTirsAuButAnnulerSansTir(logger) {
    var t = new TirsAuBut();
    t.premier = 0;
    Test.assert(t.annulerDernier() == null);
    return true;
}

(:test)
function testFinDesTirsAuButDansLeJournal(logger) {
    var m = matchJusquALaFinDuTempsReglementaire(Categories.COUPE_TAB, Categories.CENTRAL);
    m.terminerPeriode(6300);
    m.tab.premier = 0;
    m.tab.tirer(true);
    m.tab.tirer(false);
    m.terminerTAB(6500);
    Test.assertEqual(m.etat, Etat.TERMINE);
    // le résultat des tirs au but ne compte pas dans le score du match
    Test.assertEqual(m.score(0), 0);
    var lignes = m.journal.decrire(m.journal.dernier(), m.equipes);
    Test.assertEqual(lignes[0], "T.A.B. 1-0");
    Test.assertEqual(lignes[1], "DOM gagne");
    return true;
}

// ---- Sprints ----

(:test)
function testSprintCloturerEnFinDePeriode(logger) {
    var s = new Sprints();
    s.mettreAJour(7.0, 500.0, 100);
    s.mettreAJour(7.2, 507.0, 101);
    s.mettreAJour(7.1, 514.0, 102);
    s.cloturer(103);
    Test.assertEqual(s.nombre(), 1);
    Test.assertEqual(s.liste[0]["duree"], 3);
    Test.assertEqual(s.liste[0]["dist"], 14);
    Test.assert(s.enCours == null);
    return true;
}

(:test)
function testSprintVitesseInconnueIgnoree(logger) {
    var s = new Sprints();
    s.mettreAJour(null, null, 10);
    Test.assert(s.enCours == null);
    s.mettreAJour(4.9, 50.0, 11);
    Test.assert(s.enCours == null);
    return true;
}

(:test)
function testFinDePeriodeClotureLeSprint(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.sprints.mettreAJour(6.0, 100.0, 2000);
    m.sprints.mettreAJour(6.0, 106.0, 2001);
    m.terminerPeriode(2003);
    Test.assertEqual(m.sprints.nombre(), 1);
    return true;
}

// ---- Sauvegarde ----

(:test)
function testSauvegardeV1aSansChampsV1b(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    var d = Serialisation.versDict(m);
    d.remove("competition");
    d.remove("role");
    d.remove("apause15");
    d.remove("tab");
    d.remove("sprints");
    d.remove("sprint");
    d.remove("dist");
    var copie = Serialisation.depuisDict(d);
    Test.assertEqual(copie.competition, Categories.CHAMPIONNAT);
    Test.assertEqual(copie.role, Categories.CENTRAL);
    Test.assert(copie.tab == null);
    Test.assertEqual(copie.sprints.nombre(), 0);
    return true;
}

(:test)
function testSauvegardeSprintsEtAssistant(logger) {
    var m = new Match();
    m.role = Categories.ASSISTANT;
    m.demarrerPeriode(0);
    m.sprints.mettreAJour(6.0, 10.0, 100);
    m.sprints.mettreAJour(3.0, 20.0, 102);
    var copie = Serialisation.depuisDict(Serialisation.versDict(m));
    Test.assert(copie.assistant());
    Test.assertEqual(copie.sprints.nombre(), 1);
    return true;
}
