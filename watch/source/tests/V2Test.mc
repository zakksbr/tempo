import Toybox.Lang;
import Toybox.Test;

// Tests de la V2 côté montre : durée réglable, match chargé depuis le dashboard,
// compte rendu envoyé au serveur.

(:test)
function testDureeReglableSinonSelonCategorie(logger) {
    var m = new Match();
    m.categorie = 0;
    Test.assertEqual(m.dureePeriode(), 40);
    m.duree = 30;
    Test.assertEqual(m.dureePeriode(), 30);
    m.demarrerPeriode(0);
    m.terminerPeriode(1800);
    Test.assertEqual(m.prochainDepart(), 30);
    var copie = Serialisation.depuisDict(Serialisation.versDict(m));
    Test.assertEqual(copie.dureePeriode(), 30);
    return true;
}

(:test)
function testMatchChargeDepuisLeDashboard(logger) {
    var m = Serialisation.depuisServeur({
        "id" => 12, "jour" => "dim. 20/12", "heure" => "15:00", "stade" => "",
        "dom" => "CUB", "ext" => "MORON", "cdom" => 0, "cext" => 4,
        "comp" => 1, "cat" => 2, "duree" => 45, "blanc" => false, "role" => 0
    });
    Test.assertEqual(m.idServeur, 12);
    Test.assertEqual(m.equipes[1], "MORON");
    Test.assertEqual(m.couleurs[1], Couleurs.equipe(4));
    Test.assertEqual(m.competition, Categories.COUPE_PROL);
    Test.assert(!m.cartonBlanc);
    Test.assertEqual(m.etat, Etat.AVANT);
    return true;
}

(:test)
function testCompteRenduDuMatch(logger) {
    var m = new Match();
    m.idServeur = 7;
    m.equipes = ["CUB", "MORON"];
    m.demarrerPeriode(1000);
    m.periode().arrets.basculer(1100);
    m.periode().arrets.basculer(1160);
    m.ajouterBut(0, 9, m.minuteTexte(1500), 1500);
    m.terminerPeriode(3800);
    var r = Rapport.construire(m, {"distance" => 8000.0, "fcMoyenne" => 140, "fcMax" => 180}, 9000);
    Test.assertEqual(r["matchId"], 7);
    Test.assertEqual(r["fcMax"], 180);
    Test.assertEqual(r["debut"], 1000);
    Test.assertEqual(r["duree"], 45);
    Test.assertEqual(r["periodes"].size(), 1);
    Test.assertEqual(r["periodes"][0]["arrets"], 60);
    Test.assertEqual(r["periodes"][0]["fin"], 3800);
    Test.assertEqual(r["journal"].size(), 1);
    Test.assert(r["tab"] == null);
    return true;
}
