import Toybox.Lang;
import Toybox.Test;

// Tests de la file des comptes rendus et des messages de synchronisation.

// Retient ce que le transfert annonce à la fin.
class TemoinTransfert {
    var ok;
    var message;

    function initialize() {
        ok = null;
        message = null;
    }

    function noter(reussi, texte) {
        ok = reussi;
        message = texte;
    }
}

function rapportDe(debut) {
    return {"v" => 1, "debut" => debut};
}

(:test)
function testRefusDefinitifOuAReessayer(logger) {
    Test.assert(Serveur.refuse(400));
    Test.assert(Serveur.refuse(413));
    Test.assert(!Serveur.refuse(408));
    Test.assert(!Serveur.refuse(429));
    Test.assert(!Serveur.refuse(500));
    Test.assert(!Serveur.refuse(-104));
    Test.assert(!Serveur.refuse(201));
    return true;
}

(:test)
function testAccordDesMessages(logger) {
    Test.assertEqual(Serveur.compter(0, "match", "chargé"), "0 match chargé");
    Test.assertEqual(Serveur.compter(1, "timeline", "envoyée"), "1 timeline envoyée");
    Test.assertEqual(Serveur.compter(3, "match", "chargé"), "3 matchs chargés");
    return true;
}

(:test)
function testFileGardeLesCinqDerniers(logger) {
    var avant = Envois.file();
    Envois.ecrireFile([]);
    for (var i = 1; i <= 7; i += 1) {
        Envois.ajouter(rapportDe(i));
    }
    Test.assertEqual(Envois.nombre(), 5);
    Test.assertEqual(Envois.file()[0]["debut"], 3);
    Envois.ecrireFile(avant);
    return true;
}

// Deux synchronisations coup sur coup : la même réponse arrive deux fois,
// le match suivant ne doit pas partir avec.
(:test)
function testRetirerDeuxFoisNeTouchePasAuSuivant(logger) {
    var avant = Envois.file();
    Envois.ecrireFile([rapportDe(10), rapportDe(20)]);
    Envois.retirer(10);
    Envois.retirer(10);
    Test.assertEqual(Envois.nombre(), 1);
    Test.assertEqual(Envois.file()[0]["debut"], 20);
    Envois.ecrireFile(avant);
    return true;
}

// Dernier compte rendu accepté, un ancien toujours refusé : le match est bien envoyé.
(:test)
function testUnRefusNeRetientPasLeSuivant(logger) {
    var avant = Envois.file();
    Envois.ecrireFile([rapportDe(10)]);
    var temoin = new TemoinTransfert();
    var t = new Transfert(temoin.method(:noter), false);
    t.surEnvoi(400, null);
    Test.assertEqual(temoin.ok, false);
    Test.assertEqual(temoin.message, "1 timeline refusée");
    // refusé, mais gardé sur la montre
    Test.assertEqual(Envois.nombre(), 1);
    t.enCours = 20;
    t.surEnvoi(201, null);
    Test.assertEqual(temoin.ok, true);
    Test.assertEqual(temoin.message, "1 timeline envoyée\n1 timeline refusée");
    Envois.ecrireFile(avant);
    return true;
}

(:test)
function testSansReseauLaFileAttend(logger) {
    var avant = Envois.file();
    Envois.ecrireFile([rapportDe(10)]);
    var temoin = new TemoinTransfert();
    var t = new Transfert(temoin.method(:noter), true);
    t.surEnvoi(-104, null);
    Test.assertEqual(temoin.ok, false);
    Test.assert(temoin.message.find("Garmin Connect") != null);
    Test.assertEqual(Envois.nombre(), 1);
    Envois.ecrireFile(avant);
    return true;
}

// Réponse vide ou d'un autre serveur : les matchs déjà chargés restent.
(:test)
function testReponseInattendueGardeLesMatchs(logger) {
    var avant = Envois.matchsCharges();
    Envois.ecrireMatchs([{"id" => 1}, {"id" => 2}]);
    var temoin = new TemoinTransfert();
    var t = new Transfert(temoin.method(:noter), true);
    t.surMatchs(200, null);
    Test.assertEqual(temoin.ok, false);
    t.surMatchs(200, {"autre" => 1});
    Test.assertEqual(temoin.ok, false);
    Test.assertEqual(Envois.matchsCharges().size(), 2);
    Envois.retirerCharge(1);
    Envois.retirerCharge(null);
    Envois.retirerCharge(99);
    Test.assertEqual(Envois.matchsCharges().size(), 1);
    Test.assertEqual(Envois.matchsCharges()[0]["id"], 2);
    Envois.ecrireMatchs(avant);
    return true;
}
