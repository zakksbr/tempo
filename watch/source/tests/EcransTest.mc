import Toybox.Lang;
import Toybox.Test;

// Tests des calculs utilisés par les écrans et des échéances.

(:test)
function testTempsAdditionnelAjusteJamaisNegatif(logger) {
    var p = new Periode(0, 0, 45);
    p.taPropose = 1;
    p.ajusterTempsAdditionnel(1);
    Test.assertEqual(p.taPropose, 2);
    p.ajusterTempsAdditionnel(-1);
    p.ajusterTempsAdditionnel(-1);
    p.ajusterTempsAdditionnel(-1);
    Test.assertEqual(p.taPropose, 0);
    p.validerTempsAdditionnel();
    Test.assertEqual(p.taAnnonce, 0);
    Test.assert(!p.taEnAttente());
    return true;
}

// Mort subite : la fenêtre de 5 tirs suit la séance.
(:test)
function testFenetreDesTirsAuBut(logger) {
    var t = new TirsAuBut();
    t.premier = 0;
    for (var i = 0; i < 8; i += 1) {
        t.tirer(true);
    }
    Test.assertEqual(EcranTirsAuBut.premierTirAffiche(t), 0);
    t.tirer(true);
    t.tirer(true);
    Test.assertEqual(EcranTirsAuBut.premierTirAffiche(t), 1);
    return true;
}

(:test)
function testEcheanceNeVibreQuUneFois(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    Test.assert(!Echeances.verifier(m, 2099));
    Test.assert(Echeances.verifier(m, 2100));    // 10 min avant la fin
    Test.assert(!Echeances.verifier(m, 2101));
    Test.assert(Echeances.verifier(m, 2700));    // fin réglementaire
    Test.assert(m.periode().taEnAttente());
    Test.assert(!Echeances.verifier(m, 2701));
    return true;
}

(:test)
function testExclusionEtBlessureTermineesEnMemeTemps(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterCarton("B", 0, 7, "A2", "1", 0);
    m.demarrerBlessure(1, 9, 540);
    Test.assert(Echeances.verifier(m, 600));
    Test.assertEqual(m.exclusions.liste.size(), 0);
    Test.assertEqual(m.blessures.liste.size(), 0);
    return true;
}
