import Toybox.Lang;
import Toybox.Position;
import Toybox.Test;

// Étapes d'acquisition du GPS affichées sur la montre.

(:test)
function testEtapesDuGps(logger) {
    var e = new Enregistrement();
    Test.assertEqual(e.niveauGps(), 1);
    Test.assertEqual(e.libelleGps(), "RECH.");
    e.qualiteGps = Position.QUALITY_LAST_KNOWN;
    Test.assertEqual(e.niveauGps(), 1);
    e.qualiteGps = Position.QUALITY_POOR;
    Test.assertEqual(e.libelleGps(), "FAIBLE");
    e.qualiteGps = Position.QUALITY_USABLE;
    Test.assertEqual(e.libelleGps(), "MOYEN");
    e.qualiteGps = Position.QUALITY_GOOD;
    Test.assertEqual(e.libelleGps(), "OK");
    Test.assertEqual(e.couleurGps(), Couleurs.VERT);
    return true;
}
