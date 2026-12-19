import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

// Menu ouvert avec UP maintenu (maquettes 05.1 et 09.3).
// Toute action qui modifie le match demande une confirmation.
class MenuPrincipal {

    var blessuresMenu;   // chronos de blessure affichés dans le menu ("stop0", "stop1"…)

    function initialize() {
        blessuresMenu = [];
    }

    function ouvrir() {
        var match = getApp().match;
        var maintenant = Time.now().value();
        var options = [];
        if (match.etat == Etat.TAB) {
            options.add(["annulerTir", "Annuler le dernier tir", null, null]);
            options.add(["finTab", "Fin de la séance", null, null]);
            options.add(["timeline", "Timeline", null, null]);
            Choix.menu("TIRS AU BUT", options, method(:surChoix), false);
            return;
        }
        if (match.assistant()) {
            if (match.etat == Etat.EN_JEU) {
                options.add(["fin", "Fin de période", match.periode().libelleLong(), null]);
            }
            options.add(["annuler", "Annuler le dernier", null, null]);
            options.add(["timeline", "Timeline", null, null]);
            Choix.menu("MENU", options, method(:surChoix), false);
            return;
        }
        // blessures en cours en tête de liste
        var blessures = match.blessures.liste;
        blessuresMenu = blessures;
        for (var i = 0; i < blessures.size(); i += 1) {
            var b = blessures[i];
            options.add(["stop" + i.toString(), "Arrêter blessure " + b["num"].toString(),
                match.equipes[b["eq"]] + " · " + Format.court(match.blessures.duree(b, maintenant)), null]);
        }
        options.add(["remplacement", "Remplacement", null, null]);
        if (match.etat == Etat.EN_JEU) {
            options.add(["fin", "Fin de période", match.periode().libelleLong(), null]);
        }
        options.add(["blessure", "Chrono blessure", null, null]);
        options.add(["annuler", "Annuler le dernier", null, null]);
        options.add(["timeline", "Timeline", null, null]);
        Choix.menu("MENU", options, method(:surChoix), false);
    }

    function surChoix(id) {
        if (id.equals("fin")) {
            var p = getApp().match.periode();
            Confirmer.demander("Terminer la\n" + p.libelleLong() + " ?",
                Format.chrono(p.chrono(Time.now().value())), method(:surFin), true);
        } else if (id.equals("remplacement")) {
            new SaisieRemplacement().demarrer(true);
        } else if (id.equals("blessure")) {
            new SaisieBlessure().demarrer();
        } else if (id.equals("annuler")) {
            demanderAnnulation();
        } else if (id.equals("annulerTir")) {
            demanderAnnulationTir();
        } else if (id.equals("finTab")) {
            var tab = getApp().match.tab;
            Confirmer.demander("Terminer la\nséance ?",
                "t.a.b. " + tab.score(0).toString() + "-" + tab.score(1).toString(), method(:surFinTAB), true);
        } else if (id.equals("timeline")) {
            Timeline.afficher(true);
        } else if (id.find("stop") == 0) {
            arreterBlessure(id.substring(4, id.length()).toNumber());
        }
    }

    // Fin de période : seconde confirmation avant la fin du temps réglementaire.
    function surFin(oui) {
        if (!oui) {
            WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
            return;
        }
        var p = getApp().match.periode();
        if (p.chrono(Time.now().value()) < p.finReglementaire()) {
            Confirmer.demander("Avant la fin\nréglementaire", "Terminer quand même ?", method(:surFinForcee), true);
            return;
        }
        terminerPeriode();
    }

    function surFinForcee(oui) {
        if (oui) {
            terminerPeriode();
        } else {
            WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        }
    }

    // Suite de la période (maquette 07) : pause, prolongations, tirs au but ou fin.
    function terminerPeriode() {
        var match = getApp().match;
        // en assistant le score n'est pas saisi : l'arbitre dit s'il y a prolongations
        if (match.assistant() && match.periodes.size() == 2 && match.competition == Categories.COUPE_PROL) {
            Confirmer.demander("Prolongations ?", "Croix : fin du match", method(:surProlongations), true);
            return;
        }
        var suivant = match.etatSuivant();
        if (suivant == Etat.TAB) {
            Confirmer.demander("Passer aux\ntirs au but ?",
                "Égalité " + match.score(0).toString() + "-" + match.score(1).toString(), method(:surTAB), true);
            return;
        }
        appliquer(suivant);
    }

    function surProlongations(oui) {
        appliquer(oui ? Etat.PAUSE : Etat.TERMINE);
    }

    // Croix : retour au jeu, la période continue.
    function surTAB(oui) {
        if (oui) {
            appliquer(Etat.TAB);
        } else {
            WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        }
    }

    function appliquer(suivant) {
        var app = getApp();
        app.match.terminerPeriodeVers(Time.now().value(), suivant);
        app.enregistrement.tour();
        if (suivant != Etat.TAB) {
            app.enregistrement.pause();
        }
        app.sauvegarder();
        Alertes.courte();
        if (suivant == Etat.TAB) {
            // maquette 08.1 : équipe qui commence la séance
            Choix.equipes("1er TIREUR", app.match, method(:surPremier), true);
        } else {
            WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        }
    }

    function surPremier(equipe) {
        var app = getApp();
        app.match.tab.premier = equipe;
        app.sauvegarder();
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    function demanderAnnulationTir() {
        var match = getApp().match;
        var tirs = match.tab.tirs;
        if (tirs.size() == 0) {
            Toast.afficher("Rien à annuler", null, null);
            return;
        }
        var t = tirs[tirs.size() - 1];
        Confirmer.demander("Annuler le\ndernier tir ?",
            match.equipes[t["eq"]] + " · " + (t["ok"] ? "marqué" : "raté"), method(:surAnnulationTir), true);
    }

    function surAnnulationTir(oui) {
        if (oui) {
            var app = getApp();
            app.match.tab.annulerDernier();
            app.sauvegarder();
            Alertes.courte();
        }
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    function surFinTAB(oui) {
        if (oui) {
            var app = getApp();
            app.match.terminerTAB(Time.now().value());
            app.enregistrement.tour();
            app.enregistrement.pause();
            app.sauvegarder();
            Alertes.courte();
        }
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    function demanderAnnulation() {
        var match = getApp().match;
        var e = match.journal.dernier();
        if (e == null) {
            Toast.afficher("Rien à annuler", null, null);
            return;
        }
        var lignes = match.journal.decrire(e, match.equipes);
        Confirmer.demander("Annuler ?\n" + lignes[0], lignes[1], method(:surAnnulation), true);
    }

    function surAnnulation(oui) {
        if (oui) {
            var app = getApp();
            app.match.annulerDernier();
            app.sauvegarder();
            Alertes.courte();
        }
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    // Le chrono a pu s'arrêter seul à 1 min pendant que le menu était ouvert.
    function arreterBlessure(position) {
        var app = getApp();
        var choisie = blessuresMenu[position];
        var index = app.match.blessures.indexDe(choisie);
        if (index < 0) {
            Toast.afficher("Blessure " + choisie["num"].toString(), "déjà arrêtée à 1:00", null);
            return;
        }
        var b = app.match.arreterBlessure(index, Time.now().value());
        app.sauvegarder();
        Toast.afficher("Blessure " + b["num"].toString(), "durée " + Format.court(b["duree"]), null);
    }
}
