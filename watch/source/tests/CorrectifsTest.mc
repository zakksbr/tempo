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
    m.ajouterRemplacement(0, 7, 14, 3000);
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
    m.ajouterBut(0, 9, 600);
    m.ajouterCarton("J", 1, 4, "A2", 900);
    m.terminerPeriode(2800);
    m.demarrerPeriode(3600);
    m.terminerPeriode(6400);
    var copie = Sauvegarde.depuisArchive(Sauvegarde.versArchive(m, 1765000000));
    Test.assertEqual(copie.etat, Etat.TERMINE);
    Test.assertEqual(copie.equipes[1], "MORON");
    Test.assertEqual(copie.journal.liste.size(), 2);
    Test.assertEqual(copie.score(0), 1);
    var lignes = copie.journal.decrire(copie.journal.liste[1], copie.equipes);
    Test.assertEqual(lignes[0], "16' JAUNE 4");
    return true;
}
