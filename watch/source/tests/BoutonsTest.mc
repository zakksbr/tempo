import Toybox.Application;
import Toybox.Lang;
import Toybox.Test;

// Tests du bouton BACK (un appui, deux appuis, événements en double),
// de START (un seul effet par appui) et des correctifs du 20/12.

(:test)
function testBackDeuxAppuisCourtsPourRevenir(logger) {
    Retour.reinitialiser();
    Test.assert(!Retour.secondAppui(1000));   // premier appui : rappel
    Test.assert(Retour.secondAppui(2500));    // second appui en moins de 3 s : retour
    Test.assert(!Retour.secondAppui(2600));   // tout recommence
    Test.assert(!Retour.secondAppui(7000));   // trop tard : nouveau premier appui
    return true;
}

(:test)
function testBackRappelOublieEnChangeantDEcran(logger) {
    Retour.reinitialiser();
    Test.assert(!Retour.secondAppui(1000));
    Retour.annuler();
    Test.assert(!Retour.secondAppui(1500));
    return true;
}

// onKey, onBack et onKeyReleased du même appui ne comptent qu'une fois.
(:test)
function testBackUnSeulAppuiParEvenements(logger) {
    Retour.reinitialiser();
    Test.assert(Retour.appuiCourt(false, 1000));    // onKey
    Test.assert(!Retour.appuiCourt(false, 1050));   // onBack du même appui
    Test.assert(!Retour.appuiCourt(true, 1200));    // premier relâchement, même appui
    Test.assert(!Retour.appuiCourt(false, 5000));   // la montre envoie les relâchements : onKey ignoré
    Test.assert(Retour.appuiCourt(true, 5100));     // seul le relâchement compte
    return true;
}

(:test)
function testBackRelachementsSeuls(logger) {
    Retour.reinitialiser();
    Test.assert(Retour.appuiCourt(true, 1000));
    Test.assert(Retour.appuiCourt(true, 1400));     // deux appuis rapides
    return true;
}

(:test)
function testBackSansRelachementUnAppuiParOnBack(logger) {
    Retour.reinitialiser();
    Test.assert(Retour.appuiCourt(false, 1000));
    Test.assert(Retour.appuiCourt(false, 1600));
    return true;
}

(:test)
function testStartUnSeulEffetParAppui(logger) {
    Test.assert(Boutons.startAccepte(5000000));
    Test.assert(!Boutons.startAccepte(5000100));    // onSelect du même appui
    Test.assert(Boutons.startAccepte(5000400));
    return true;
}

(:test)
function testTirsAuButSerieDeCinq(logger) {
    var t = new TirsAuBut();
    t.premier = 0;
    Test.assertEqual(Categories.TAB_SERIE, 5);
    Test.assertEqual(t.restants(0), 5);
    t.tirer(true);
    Test.assertEqual(t.restants(0), 4);
    Test.assertEqual(t.restants(1), 5);
    return true;
}

// Menu ouvert, puis le chrono de blessure s'arrête seul à 1 min.
(:test)
function testBlessureDejaArreteeDepuisLeMenu(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.demarrerBlessure(1, 9, 100);
    var b = m.blessures.liste[0];
    Test.assertEqual(m.blessures.indexDe(b), 0);
    m.terminerBlessures(161);
    Test.assertEqual(m.blessures.indexDe(b), -1);
    return true;
}

(:test)
function testMatchChargeAvecValeursManquantes(logger) {
    var m = Serialisation.depuisServeur({"id" => 3});
    Test.assertEqual(m.idServeur, 3);
    Test.assertEqual(m.equipes[0], "DOM");
    Test.assertEqual(m.equipes[1], "EXT");
    Test.assertEqual(m.competition, Categories.CHAMPIONNAT);
    Test.assertEqual(m.role, Categories.CENTRAL);
    Test.assert(m.cartonBlanc);
    Test.assertEqual(m.dureePeriode(), 45);
    return true;
}

// Sauvegarde illisible : nouveau match au lieu d'un plantage à l'ouverture.
(:test)
function testSauvegardeIllisible(logger) {
    var avant = Application.Storage.getValue(Sauvegarde.CLE);
    Application.Storage.setValue(Sauvegarde.CLE, {"etat" => Etat.EN_JEU});
    Test.assert(Sauvegarde.charger() == null);
    Application.Storage.setValue(Sauvegarde.CLE, {"etat" => Etat.TAB, "periodes" => [], "journal" => [],
        "exclusions" => [], "blessures" => [], "equipes" => ["A", "B"], "couleurs" => [0, 0]});
    Test.assert(Sauvegarde.charger() == null);
    var m = new Match();
    m.demarrerPeriode(0);
    Sauvegarde.enregistrer(m);
    Test.assertEqual(Sauvegarde.charger().etat, Etat.EN_JEU);
    if (avant == null) {
        Application.Storage.deleteValue(Sauvegarde.CLE);
    } else {
        Application.Storage.setValue(Sauvegarde.CLE, avant);
    }
    return true;
}

// Fin du match aux tirs au but (coupe, t.a.b. directs) : toutes les étapes.
(:test)
function testCoupeTabDirectsDeBoutEnBout(logger) {
    var m = new Match();
    m.competition = Categories.COUPE_TAB;
    m.duree = 40;
    m.demarrerPeriode(0);
    Test.assertEqual(m.periode().finReglementaire(), 2400);
    m.ajouterBut(0, 9, m.minuteTexte(600), 600);
    m.terminerPeriode(2500);
    Test.assertEqual(m.etat, Etat.PAUSE);
    Test.assertEqual(m.minuteTexte(2600), "40");
    m.lancerPause(2600);
    m.terminerPause(3500);
    m.demarrerPeriode(3600);
    Test.assertEqual(m.periode().minuteDepart, 40);
    Test.assertEqual(m.periode().finReglementaire(), 4800);
    m.ajouterBut(1, 4, m.minuteTexte(4000), 4000);
    Test.assertEqual(m.etatSuivant(), Etat.TAB);
    m.terminerPeriode(6100);
    Test.assertEqual(m.etat, Etat.TAB);
    m.tab.premier = 1;
    var tirs = [true, true, true, false, true, true, true, false, true, true];
    for (var i = 0; i < tirs.size() && m.tab.vainqueur() == null; i += 1) {
        m.tab.tirer(tirs[i]);
    }
    Test.assertEqual(m.tab.vainqueur(), 1);
    m.terminerTAB(6500);
    Test.assertEqual(m.etat, Etat.TERMINE);
    var copie = Serialisation.depuisDict(Serialisation.versDict(m));
    Test.assertEqual(copie.tab.vainqueur(), 1);
    var r = Rapport.construire(m, {"distance" => 8000.0, "fcMoyenne" => 140, "fcMax" => 180}, 9000);
    Test.assertEqual(r["duree"], 40);
    Test.assertEqual(r["tab"]["premier"], 1);
    return true;
}

(:test)
function testNomsDEquipeAbreges(logger) {
    Test.assertEqual(Format.abreviation("Taillanaise", "EXT"), "TAILLA");
    Test.assertEqual(Format.abreviation("aur", "DOM"), "AUR");
    Test.assertEqual(Format.abreviation(null, "DOM"), "DOM");
    Test.assertEqual(Format.abreviation("", "EXT"), "EXT");
    var m = Serialisation.depuisServeur({"id" => 1, "dom" => "AUROSSAIS", "ext" => "TAI"});
    Test.assertEqual(m.equipes[0], "AUROSS");
    Test.assertEqual(m.equipes[1], "TAI");
    return true;
}

// Timeline refermée par BACK : la fin de cet appui n'ouvre pas une nouvelle timeline.
(:test)
function testBackConsommeParUnAutreEcran(logger) {
    Retour.reinitialiser();
    Test.assert(Retour.appuiCourt(false, 1000));    // ouvre la timeline
    Retour.consommer(3000);                         // la timeline se ferme sur BACK
    Test.assert(!Retour.appuiCourt(true, 3150));    // relâchement du même appui
    Test.assert(Retour.appuiCourt(true, 6000));     // appui suivant : compté
    return true;
}
