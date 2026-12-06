import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

// Menu ouvert avec UP maintenu (maquette 05.1).
// Toute action qui modifie le match demande une confirmation.
class MenuPrincipal {

    function initialize() {
    }

    function ouvrir() {
        var match = getApp().match;
        var maintenant = Time.now().value();
        var options = [];
        // blessures en cours en tête de liste
        var blessures = match.blessures.liste;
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
        Choix.afficher("MENU", options, method(:surChoix), false);
    }

    function surChoix(id) {
        if (id.equals("fin")) {
            var p = getApp().match.periode();
            Confirmer.demander("Terminer la\n" + p.libelleLong() + " ?",
                Format.chrono(p.chrono(Time.now().value())), method(:surFin), true);
        } else if (id.equals("remplacement")) {
            new SaisieRemplacement().demarrer();
        } else if (id.equals("blessure")) {
            new SaisieBlessure().demarrer();
        } else if (id.equals("annuler")) {
            demanderAnnulation();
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

    function terminerPeriode() {
        var app = getApp();
        app.match.terminerPeriode(Time.now().value());
        app.enregistrement.tour();
        app.sauvegarder();
        Alertes.courte();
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

    function arreterBlessure(index) {
        var app = getApp();
        var b = app.match.arreterBlessure(index, Time.now().value());
        app.sauvegarder();
        Toast.afficher("Blessure " + b["num"].toString(), "durée " + Format.court(b["duree"]), null);
    }
}
