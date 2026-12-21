import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Accueil de la montre (maquette 10) : au lancement, avant le coup d'envoi.
//   Matchs chargés   matchs téléchargés depuis le dashboard, utilisables sans téléphone
//   Synchroniser     envoie les timelines en attente, télécharge les matchs à venir
//   Nouveau match    réglé sur la montre (UP maintenu sur l'écran suivant)
class AccueilFlux {

    var choix;   // match chargé en cours de confirmation

    function initialize() {
        choix = null;
    }

    function options() {
        var options = [];
        var charges = Envois.matchsCharges();
        if (charges.size() > 0) {
            options.add(["charges", "Matchs chargés", charges.size().toString() + " à venir", null]);
        }
        var attente = Envois.nombre();
        var detail = (attente > 0)
            ? attente.toString() + " timeline" + ((attente > 1) ? "s" : "") + " à envoyer"
            : ((Envois.derniereSynchro() == null) ? "jamais faite" : "dernière " + Format.dateCourte(Envois.derniereSynchro()));
        options.add(["synchro", "Synchroniser", detail, null]);
        options.add(["nouveau", "Nouveau match", "réglé sur la montre", null]);
        return options;
    }

    function surChoix(id) {
        if (id.equals("nouveau")) {
            var app = getApp();
            app.match = app.nouveauMatch();
            app.sauvegarder();
            WatchUi.switchToView(new MainView(), new MainDelegate(), WatchUi.SLIDE_IMMEDIATE);
        } else if (id.equals("synchro")) {
            Synchro.lancer();
        } else if (id.equals("charges")) {
            afficherCharges();
        }
    }

    // Maquette 10.3 : du plus proche au plus lointain (ordre du serveur).
    function afficherCharges() {
        var liste = Envois.matchsCharges();
        var options = [];
        for (var i = 0; i < liste.size(); i += 1) {
            var d = liste[i];
            var m = Serialisation.depuisServeur(d);
            var quand = (d["jour"] == null || d["heure"] == null) ? null : d["jour"] + " · " + d["heure"];
            options.add([i, m.equipes[0] + " - " + m.equipes[1], quand, null]);
        }
        Choix.menu("Matchs chargés", options, method(:surCharge), false);
    }

    // Maquette 10.4 : résumé du match, START pour le charger.
    function surCharge(index) {
        var liste = Envois.matchsCharges();
        if (index >= liste.size()) {
            return;
        }
        choix = liste[index];
        var m = Serialisation.depuisServeur(choix);
        var resume = Categories.libelle(m.categorie) + ", 2 × " + m.dureePeriode().toString() + "\n"
            + Categories.libelleCompetition(m.competition) + ", " + Categories.libelleRole(m.role);
        Confirmer.demander(m.equipes[0] + " - " + m.equipes[1] + "\nCharger ?", resume, method(:surConfirmation), false);
    }

    function surConfirmation(oui) {
        if (!oui) {
            WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
            return;
        }
        var app = getApp();
        app.match = Serialisation.depuisServeur(choix);
        app.sauvegarder();
        // retire la confirmation et la liste, puis remplace l'accueil par l'écran principal
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        WatchUi.switchToView(new MainView(), new MainDelegate(), WatchUi.SLIDE_IMMEDIATE);
    }
}

module Accueil {

    // Vue et délégué de l'accueil (getInitialView). L'accueil est toujours la
    // première vue de l'appli : BACK y quitte l'appli.
    function vue() {
        var flux = new AccueilFlux();
        var v = new ListeView("TEMPO", flux.options(), 0, false);
        v.logo = WatchUi.loadResource(Rez.Drawables.Logo);
        var d = new ListeDelegate(v, flux.method(:surChoix), false);
        d.racine = true;
        return [v, d];
    }

    // Remplace la vue courante (première vue de l'appli) par l'accueil.
    function afficher() {
        var a = vue();
        WatchUi.switchToView(a[0], a[1], WatchUi.SLIDE_IMMEDIATE);
    }
}

// Maquette 10.2 : synchronisation en cours (arc qui tourne sur le bord), puis
// résultat, affiché plus longtemps en cas d'échec : il dit quoi faire.
class SynchroView extends WatchUi.View {

    const DUREE_OK = 3000;       // ms
    const DUREE_ERREUR = 6000;   // ms
    const IMAGE = 80;            // ms entre deux images de l'animation

    var etat;      // "encours", "ok" ou "erreur"
    var message;
    var minuteur;
    var angle;     // début de l'arc, en degrés

    function initialize() {
        View.initialize();
        etat = "encours";
        message = "via Garmin Connect";
        minuteur = null;
        angle = 90;
    }

    // Le résultat peut arriver avant l'affichage (adresse non réglée).
    function onShow() {
        if (etat.equals("encours")) {
            minuteur = new Timer.Timer();
            minuteur.start(method(:avancer), IMAGE, true);
        }
    }

    function avancer() {
        angle = (angle + 350) % 360;
        WatchUi.requestUpdate();
    }

    function terminer(ok, texte) {
        arreter();
        etat = ok ? "ok" : "erreur";
        message = texte;
        Alertes.courte();
        WatchUi.requestUpdate();
        minuteur = new Timer.Timer();
        minuteur.start(method(:retour), ok ? DUREE_OK : DUREE_ERREUR, false);
    }

    function retour() {
        minuteur = null;
        Accueil.afficher();
    }

    function onHide() {
        arreter();
    }

    function arreter() {
        if (minuteur != null) {
            minuteur.stop();
            minuteur = null;
        }
    }

    function onUpdate(dc) {
        Dessin.fond(dc);
        if (etat.equals("encours")) {
            var c = dc.getWidth() / 2;
            Dessin.anneau(dc, 0.0, Couleurs.PISTE, Dessin.ANNEAU);
            dc.setPenWidth(Dessin.ANNEAU);
            dc.setColor(Couleurs.BLEU_PAUSE, Graphics.COLOR_TRANSPARENT);
            dc.drawArc(c, c, c - Dessin.ANNEAU / 2, Graphics.ARC_CLOCKWISE, angle, (angle + 270) % 360);
            dc.setPenWidth(1);
            Dessin.ligne(dc, 178, 50, "Synchronisation", Graphics.COLOR_WHITE);
            Dessin.ligne(dc, 228, 30, message, Couleurs.GRIS);
            return;
        }
        var ok = etat.equals("ok");
        Dessin.anneau(dc, 1.0, ok ? Couleurs.VERT : Couleurs.ROUGE, Dessin.ANNEAU);
        Dessin.ligne(dc, 130, 50, ok ? "Synchronisé" : "Échec", Graphics.COLOR_WHITE);
        Dessin.lignes(dc, 218, 34, message, ok ? Couleurs.GRIS : Couleurs.ORANGE, Dessin.A_COTE_ANNEAU);
    }
}

class SynchroDelegate extends WatchUi.BehaviorDelegate {

    function initialize() {
        BehaviorDelegate.initialize();
    }

    // BACK : retour à l'accueil (la réponse éventuelle est ignorée).
    function onBack() {
        Retour.consommer(System.getTimer());
        Synchro.enCours = null;
        Accueil.afficher();
        return true;
    }

    function onTap(evenement) {
        return true;
    }
}

// Une synchronisation lancée depuis l'accueil (gardée en mémoire le temps des échanges).
class SynchroFlux {

    var vue;
    var transfert;

    function initialize() {
        vue = new SynchroView();
        transfert = null;
    }

    function demarrer() {
        WatchUi.switchToView(vue, new SynchroDelegate(), WatchUi.SLIDE_IMMEDIATE);
        transfert = new Transfert(method(:surFin), true);
        transfert.demarrer();
    }

    function surFin(ok, message) {
        transfert = null;
        if (Synchro.enCours == self) {
            vue.terminer(ok, message);
        }
    }
}

module Synchro {

    var enCours = null;

    // Remplace l'accueil par l'écran de synchronisation et lance les échanges.
    function lancer() {
        enCours = new SynchroFlux();
        enCours.demarrer();
    }
}
