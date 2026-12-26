import Toybox.Activity;
import Toybox.Application;
import Toybox.Lang;
import Toybox.Time;
import Toybox.Timer;
import Toybox.WatchUi;

// Point d'entrée de l'appli Tempo.
class TempoApp extends Application.AppBase {

    var match;
    var enregistrement;
    var minuteur;
    var ecranLibre;   // écran principal affiché : ni menu, ni saisie en cours
    var transfert;    // envoi du compte rendu en cours, après le match

    function initialize() {
        AppBase.initialize();
        ecranLibre = false;
    }

    function onStart(etat) {
        match = Sauvegarde.charger();
        if (match == null || match.issue != null) {
            match = nouveauMatch();
        }
        // un sprint interrompu par la fermeture de l'appli ne dure pas jusqu'à sa réouverture
        match.sprints.enCours = null;
        enregistrement = new Enregistrement();
        enregistrement.activerCapteurs();
        // reprise après une fermeture en plein match : une nouvelle activité démarre
        if (match.etat == Etat.EN_JEU || match.etat == Etat.TAB) {
            enregistrement.demarrer();
        } else if (match.etat == Etat.PAUSE) {
            enregistrement.demarrer();
            enregistrement.pause();
        }
        minuteur = new Timer.Timer();
        minuteur.start(method(:chaqueSeconde), 1000, true);
    }

    function onStop(etat) {
        if (minuteur != null) {
            minuteur.stop();
        }
        // fermeture en plein match (batterie, système) : l'activité déjà
        // enregistrée est sauvée au lieu d'être perdue ; une nouvelle
        // activité reprend à la réouverture
        if (match.etat == Etat.EN_JEU || match.etat == Etat.PAUSE || match.etat == Etat.TAB
            || (match.etat == Etat.TERMINE && match.issue == null)) {
            enregistrement.enregistrer(match.sprints.nombre());
        }
        sauvegarder();
        enregistrement.couperCapteurs();
    }

    // Avant le coup d'envoi : accueil (matchs chargés, synchro, nouveau match).
    // Match en cours ou terminé : écran principal directement.
    function getInitialView() {
        if (match.etat == Etat.AVANT) {
            return Accueil.vue();
        }
        return [new MainView(), new MainDelegate()];
    }

    // Alertes, exclusions, sprints et rafraîchissement de l'écran.
    function chaqueSeconde() {
        enregistrement.majGps();
        var maintenant = Time.now().value();
        var change = Echeances.verifier(match, maintenant);
        // jamais en même temps qu'une autre alerte, ni pendant une saisie
        if (!change && ecranLibre && lireReglage("rappel", true)) {
            change = Echeances.rappeler(match, maintenant);
        }
        if (match.etat == Etat.EN_JEU) {
            var avant = match.sprints.nombre();
            var info = Activity.getActivityInfo();
            if (info != null) {
                match.sprints.mettreAJour(info.currentSpeed, info.elapsedDistance, maintenant);
            }
            if (match.sprints.nombre() != avant) {
                change = true;
            }
        }
        if (change) {
            sauvegarder();
        }
        WatchUi.requestUpdate();
    }

    // Nouveau match à partir des réglages saisis dans l'appli Garmin Connect.
    function nouveauMatch() {
        var m = new Match();
        m.equipes = [
            Format.abreviation(lireReglage("equipeDomicile", "DOM"), "DOM"),
            Format.abreviation(lireReglage("equipeExterieur", "EXT"), "EXT")
        ];
        m.couleurs = [
            Couleurs.equipe(lireReglage("couleurDomicile", 0)),
            Couleurs.equipe(lireReglage("couleurExterieur", 4))
        ];
        m.categorie = lireReglage("categorie", 1);
        m.cartonBlanc = lireReglage("cartonBlanc", true);
        m.competition = lireReglage("competition", Categories.CHAMPIONNAT);
        var duree = lireReglage("duree", 0);
        m.duree = (duree == 0) ? null : duree;
        m.role = lireReglage("role", Categories.CENTRAL);
        return m;
    }

    function lireReglage(cle, defaut) {
        var valeur = Application.Properties.getValue(cle);
        return (valeur == null) ? defaut : valeur;
    }

    // Réglages modifiés depuis le téléphone : pris en compte avant le coup d'envoi,
    // sauf si un match du dashboard est chargé, qui a les siens.
    function onSettingsChanged() {
        if (match.etat == Etat.AVANT && match.idServeur == null) {
            match = nouveauMatch();
            WatchUi.requestUpdate();
        }
    }

    function sauvegarder() {
        if (match.issue != null) {
            Sauvegarde.effacer();
        } else {
            Sauvegarde.enregistrer(match);
        }
    }

    function enregistrerActivite() {
        terminerActivite("enregistree");
    }

    // La timeline est gardée (matchs précédents), seule l'activité est supprimée.
    function supprimerActivite() {
        terminerActivite("supprimee");
    }

    // Fin du match. Le compte rendu est construit avant l'arrêt de l'activité
    // (distance, cardio) ; l'activité est enregistrée (ou supprimée) avant
    // tout ce qui touche au stockage de la montre.
    // Maquette 10.6 : la timeline part ensuite vers le dashboard. Téléphone
    // injoignable : elle reste en file et partira à la prochaine synchronisation.
    function terminerActivite(issue) {
        match.issue = issue;
        var rapport = Rapport.construire(match, enregistrement.mesures(), Time.now().value());
        if (issue.equals("enregistree")) {
            enregistrement.enregistrer(match.sprints.nombre());
        } else {
            enregistrement.supprimer();
        }
        Sauvegarde.archiver(match);
        Envois.ajouter(rapport);
        Envois.retirerCharge(match.idServeur);
        sauvegarder();
        match.envoi = "encours";
        transfert = new Transfert(method(:surEnvoi), false);
        transfert.demarrer();
        WatchUi.requestUpdate();
    }

    function surEnvoi(ok, message) {
        transfert = null;
        match.envoi = ok ? "envoye" : "attente";
        WatchUi.requestUpdate();
    }
}

function getApp() as TempoApp {
    return Application.getApp() as TempoApp;
}
