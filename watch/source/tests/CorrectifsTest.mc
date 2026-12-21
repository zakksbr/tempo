import Toybox.Lang;
import Toybox.Test;

// Tests des corrections après les premiers matchs : changements à la
// mi-temps, listes aux boutons, timeline gardée après le match.

(:test)
function testChangementALaMiTempsNoteA45(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.terminerPeriode(2800);
    Test.assertEqual(m.etat, Etat.PAUSE);
    m.ajouterRemplacement(0, 7, 14, m.minuteTexte(3000), 3000);
    Test.assertEqual(m.journal.dernier()["min"], "45");
    var lignes = m.journal.decrire(m.journal.dernier(), m.equipes);
    Test.assertEqual(lignes[0], "45' CHGT 7 > 14");
    return true;
}

(:test)
function testChangementALaMiTempsEnU15NoteA40(logger) {
    var m = new Match();
    m.categorie = 0;
    m.demarrerPeriode(0);
    m.terminerPeriode(2500);
    Test.assertEqual(m.minuteTexte(2600), "40");
    return true;
}

(:test)
function testListeEnBoucle(logger) {
    Test.assertEqual(Liste.suivant(0, 99, -1), 98);
    Test.assertEqual(Liste.suivant(98, 99, 1), 0);
    Test.assertEqual(Liste.suivant(5, 99, 1), 6);
    Test.assertEqual(Liste.suivant(0, 1, 1), 0);
    Test.assertEqual(Liste.suivant(0, 0, 1), 0);
    return true;
}

(:test)
function testArchiveGardeLaTimeline(logger) {
    var m = new Match();
    m.equipes = ["CUB", "MORON"];
    m.demarrerPeriode(0);
    m.ajouterBut(0, 9, m.minuteTexte(600), 600);
    m.ajouterCarton("J", 1, 4, "A2", m.minuteTexte(900), 900);
    m.terminerPeriode(2800);
    m.demarrerPeriode(3600);
    m.terminerPeriode(6400);
    var copie = Serialisation.depuisArchive(Serialisation.versArchive(m, 1765000000));
    Test.assertEqual(copie.etat, Etat.TERMINE);
    Test.assertEqual(copie.equipes[1], "MORON");
    Test.assertEqual(copie.journal.liste.size(), 2);
    Test.assertEqual(copie.score(0), 1);
    var lignes = copie.journal.decrire(copie.journal.liste[1], copie.equipes);
    Test.assertEqual(lignes[0], "16' JAUNE 4");
    return true;
}

(:test)
function testFinDeMiTempsNeLancePasLa2ePeriode(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.terminerPeriode(2800);
    // fin de la 1re période : le chrono de mi-temps attend d'être lancé
    Test.assert(!m.pauseLancee());
    Test.assertEqual(m.dureePause(2900), 0);
    m.lancerPause(2800);
    Test.assert(!m.attenteReprise());
    Test.assertEqual(m.dureePause(3100), 300);
    m.terminerPause(3700);
    // la mi-temps est finie mais la 2e période attend son coup d'envoi
    Test.assertEqual(m.etat, Etat.PAUSE);
    Test.assert(m.attenteReprise());
    Test.assertEqual(m.periodes.size(), 1);
    // chrono de pause figé à 15:00
    Test.assertEqual(m.dureePause(3800), 900);
    var copie = Serialisation.depuisDict(Serialisation.versDict(m));
    Test.assert(copie.attenteReprise());
    m.demarrerPeriode(3750);
    Test.assert(!m.attenteReprise());
    Test.assertEqual(Format.chrono(m.periode().chrono(3750)), "45:00");
    return true;
}

// Montre allumée depuis plus de 24 jours : System.getTimer() est négatif.
// START ne doit pas être pris pour un toucher de l'écran.
(:test)
function testEcartTimerNegatif(logger) {
    Test.assert(Boutons.ecart(null, -2000000000) > 600);
    Test.assertEqual(Boutons.ecart(-2000000000, -1999999500), 500);
    Test.assert(Boutons.ecart(1000, 500) > 600);
    return true;
}

// Blessure : à 1 min, le chrono disparaît et reste dans le journal (1:00).
(:test)
function testBlessureRetireeAUneMinute(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.demarrerBlessure(0, 7, 600);
    Test.assertEqual(m.terminerBlessures(659).size(), 0);
    Test.assertEqual(m.blessures.liste.size(), 1);
    var finies = m.terminerBlessures(661);
    Test.assertEqual(finies.size(), 1);
    Test.assertEqual(finies[0]["duree"], 60);
    Test.assertEqual(m.blessures.liste.size(), 0);
    Test.assertEqual(m.journal.dernier()["type"], "blessure");
    return true;
}

