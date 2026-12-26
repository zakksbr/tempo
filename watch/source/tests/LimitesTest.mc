import Toybox.Lang;
import Toybox.Test;

// Cas limites : bornes des minutes, index hors des listes, annulations, séance interrompue.

(:test)
function testMinuteAuxBornes(logger) {
    var m = new Match();
    m.demarrerPeriode(1000);
    Test.assertEqual(m.minuteTexte(1000), "1");
    Test.assertEqual(m.minuteTexte(1059), "1");
    Test.assertEqual(m.minuteTexte(1060), "2");
    Test.assertEqual(m.minuteTexte(1000 + 2699), "45");
    Test.assertEqual(m.minuteTexte(1000 + 2700), "45+1");
    Test.assertEqual(m.minuteTexte(1000 + 2760), "45+2");
    return true;
}

(:test)
function testMinuteAvantLeMatch(logger) {
    var m = new Match();
    Test.assertEqual(m.minuteTexte(500), "0");
    Test.assert(m.periode() == null);
    Test.assert(m.journal.dernier() == null);
    Test.assert(m.annulerDernier() == null);
    Test.assert(m.dernierRemplacement() == null);
    return true;
}

(:test)
function testTempsAdditionnelAuxBornes(logger) {
    var a = new Arrets();
    Test.assertEqual(a.tempsAdditionnel(0), 0);
    a.cumul = 1;
    Test.assertEqual(a.tempsAdditionnel(0), 1);
    a.cumul = 60;
    Test.assertEqual(a.tempsAdditionnel(0), 1);
    a.cumul = 61;
    Test.assertEqual(a.tempsAdditionnel(0), 2);
    // fin de période pendant un arrêt : il est compté, une seule fois
    a.basculer(100);
    a.finir(130);
    a.finir(500);
    Test.assertEqual(a.total(900), 91);
    return true;
}

(:test)
function testReglagesHorsDesListes(logger) {
    Test.assertEqual(Couleurs.equipe(-1), Couleurs.equipe(0));
    Test.assertEqual(Couleurs.equipe(99), Couleurs.equipe(0));
    Test.assertEqual(Couleurs.equipe(null), Couleurs.equipe(0));
    Test.assertEqual(Categories.libelle(null), "U17");
    Test.assertEqual(Categories.libelle(12), "U17");
    Test.assertEqual(Categories.libelleCompetition(-1), "Championnat");
    Test.assertEqual(Categories.dureePeriode(null), 45);
    Test.assertEqual(Motifs.libelle("Z9"), "");
    Test.assertEqual(Periode.libelleCourt(8), "1re MT");
    return true;
}

(:test)
function testChaqueMotifEstUnique(logger) {
    var listes = [Motifs.avertissements(), Motifs.exclusions()];
    var vus = {};
    for (var l = 0; l < 2; l += 1) {
        for (var i = 0; i < listes[l].size(); i += 1) {
            var code = listes[l][i][0];
            Test.assert(!vus.hasKey(code));
            vus[code] = true;
            Test.assertEqual(Motifs.libelle(code), listes[l][i][1]);
        }
    }
    Test.assert(vus.hasKey(Motifs.BLANC));
    Test.assert(vus.hasKey(Motifs.SECOND_JAUNE));
    return true;
}

(:test)
function testFormats(logger) {
    Test.assertEqual(Format.chrono(0), "00:00");
    Test.assertEqual(Format.chrono(null), "00:00");
    Test.assertEqual(Format.chrono(-5), "00:00");
    Test.assertEqual(Format.chrono(7265), "121:05");
    Test.assertEqual(Format.court(605), "10:05");
    Test.assertEqual(Format.court(null), "0:00");
    Test.assert(Format.dateCourte(null) == null);
    return true;
}

// Deux joueurs du même numéro exclus dans chaque équipe : une annulation n'en libère qu'un.
(:test)
function testAnnulerNeLibereQueLeBonJoueur(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.ajouterCarton("B", 0, 7, "A2", "1", 10);
    m.ajouterCarton("B", 1, 7, "A2", "1", 20);
    m.annulerDernier();
    Test.assertEqual(m.exclusions.liste.size(), 1);
    Test.assertEqual(m.exclusions.liste[0]["eq"], 0);
    // annuler un but ne touche pas aux exclusions
    m.ajouterBut(0, 7, "2", 30);
    m.annulerDernier();
    Test.assertEqual(m.exclusions.liste.size(), 1);
    return true;
}

(:test)
function testJauneDUnAutreJoueurNeComptePas(logger) {
    var j = new Journal();
    j.ajouter({"type" => "carton", "eq" => 0, "num" => 6, "c" => "J", "min" => "10", "motif" => "A1", "ts" => 0});
    j.ajouter({"type" => "carton", "eq" => 1, "num" => 7, "c" => "R", "min" => "12", "motif" => "E4", "ts" => 0});
    Test.assertEqual(j.minuteJaune(0, 6), "10");
    Test.assert(j.minuteJaune(1, 6) == null);
    Test.assert(j.minuteJaune(1, 7) == null);
    return true;
}

// Plusieurs blessés : chacun garde sa durée, l'arrêt de l'un ne change pas les autres.
(:test)
function testPlusieursBlesses(logger) {
    var m = new Match();
    m.demarrerPeriode(0);
    m.demarrerBlessure(0, 5, 100);
    m.demarrerBlessure(1, 8, 130);
    m.arreterBlessure(0, 140);
    Test.assertEqual(m.journal.dernier()["duree"], 40);
    Test.assertEqual(m.blessures.liste.size(), 1);
    Test.assertEqual(m.blessures.liste[0]["num"], 8);
    // appli restée fermée longtemps : la durée ne dépasse pas la minute
    Test.assertEqual(m.terminerBlessures(9000).size(), 1);
    Test.assertEqual(m.journal.dernier()["duree"], 60);
    return true;
}

(:test)
function testSeanceDeTirsArreteeSansVainqueur(logger) {
    var m = new Match();
    m.competition = Categories.COUPE_TAB;
    m.equipes = ["LYS", "ROCHE"];
    m.demarrerPeriode(0);
    finirPeriode(m, 2700);
    m.demarrerPeriode(3600);
    finirPeriode(m, 6300);
    Test.assertEqual(m.etat, Etat.TAB);
    m.tab.premier = 1;
    m.tab.tirer(true);
    m.tab.tirer(true);
    m.terminerTAB(6500);
    Test.assertEqual(m.etat, Etat.TERMINE);
    var lignes = m.journal.decrire(m.journal.dernier(), m.equipes);
    Test.assertEqual(lignes[0], "T.A.B. 1-1");
    Test.assertEqual(lignes[1], "sans vainqueur");
    lignes = m.journal.decrire({"type" => "tab", "s0" => 3, "s1" => 4, "min" => "TAB"}, m.equipes);
    Test.assertEqual(lignes[1], "ROCHE gagne");
    return true;
}

(:test)
function testMessageSeffaceApresCinqSecondes(logger) {
    var m = new Match();
    Test.assert(m.messageActif(0) == null);
    m.definirMessage("Bonjour", 100);
    Test.assertEqual(m.messageActif(104), "Bonjour");
    Test.assert(m.messageActif(105) == null);
    return true;
}

(:test)
function testSauvegardesAbimees(logger) {
    var d = Serialisation.versDict(new Match());
    Test.assert(Serialisation.lisible(d));
    var champs = ["etat", "periodes", "journal", "exclusions", "blessures", "equipes", "couleurs"];
    for (var i = 0; i < champs.size(); i += 1) {
        var abime = Serialisation.versDict(new Match());
        abime[champs[i]] = null;
        Test.assert(!Serialisation.lisible(abime));
    }
    d["equipes"] = ["LYS"];
    Test.assert(!Serialisation.lisible(d));
    d = Serialisation.versDict(new Match());
    d["periodes"] = [12];
    Test.assert(!Serialisation.lisible(d));
    d = Serialisation.versDict(new Match());
    d["etat"] = 42;
    Test.assert(!Serialisation.lisible(d));
    Test.assert(!Serialisation.lisible(null));
    Test.assert(!Serialisation.lisible("texte"));
    return true;
}

// Compte rendu d'un match arrêté avant le coup d'envoi ou à la mi-temps : complet malgré tout.
(:test)
function testCompteRenduDUnMatchInterrompu(logger) {
    var vide = {"distance" => null, "fcMoyenne" => null, "fcMax" => null};
    var r = Rapport.construire(new Match(), vide, 9000);
    Test.assertEqual(r["debut"], 9000);
    Test.assertEqual(r["periodes"].size(), 0);
    Test.assert(r["matchId"] == null);
    return true;
}
