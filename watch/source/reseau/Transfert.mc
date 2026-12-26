import Toybox.Application;
import Toybox.Communications;
import Toybox.Lang;

// Échanges avec le serveur, via l'appli Garmin Connect de l'iPhone (Tailscale actif).
// Adresse : réglage "serveur" (resources/settings/serveur.xml, non versionné).
module Serveur {

    // Réglage "serveur" (resources/settings/serveur.xml, non versionné), null s'il n'existe pas.
    function base() {
        try {
            return Application.Properties.getValue("serveur");
        } catch (e) {
            return null;
        }
    }

    function adresse(chemin) {
        var base = Serveur.base();
        if (base == null) {
            return null;
        }
        if (base.length() > 0 && base.substring(base.length() - 1, base.length()).equals("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base + chemin;
    }

    function adresseReglee() {
        var base = Serveur.base();
        return base != null && base.find("https://") == 0 && base.find("MACHINE.TAILNET") == null;
    }

    // Message affiché selon le code de réponse de makeWebRequest : quoi faire,
    // puis le code, utile pour chercher la cause.
    function messageErreur(code) {
        if (code == -104) {
            return "Téléphone déconnecté.\nOuvrez Garmin Connect\nsur l'iPhone";
        }
        if (code < 0) {
            return "Serveur injoignable.\nActivez Tailscale\nsur l'iPhone (" + code.toString() + ")";
        }
        return "Le serveur a répondu\npar une erreur (" + code.toString() + ")";
    }

    // Envoi refusé pour ce qu'il contient : le renvoyer aussitôt ne servirait à rien,
    // les suivants doivent passer. Délai dépassé (408) et trop de demandes (429) : à réessayer.
    function refuse(code) {
        return code >= 400 && code < 500 && code != 408 && code != 429;
    }

    // « 1 timeline envoyée », « 2 matchs chargés »
    function compter(n, nom, etat) {
        var s = (n > 1) ? "s" : "";
        return n.toString() + " " + nom + s + " " + etat + s;
    }
}

// Une synchronisation ou un envoi : envoie la file des comptes rendus,
// puis (synchronisation) télécharge les matchs à venir.
// Un compte rendu refusé reste dans la file sans retenir les suivants.
// rappel(ok, message) à la fin ; après un match, ok parle du dernier compte rendu, le sien.
class Transfert {

    var rappel;
    var telecharger;
    var rang;            // position dans la file : les refusés sont laissés derrière
    var enCours;         // coup d'envoi du match en cours d'envoi, qui le désigne dans la file
    var envoyes;
    var refuses;
    var dernierRefuse;

    function initialize(methode, avecTelechargement) {
        rappel = methode;
        telecharger = avecTelechargement;
        rang = 0;
        enCours = null;
        envoyes = 0;
        refuses = 0;
        dernierRefuse = false;
    }

    function demarrer() {
        if (!Serveur.adresseReglee()) {
            rappel.invoke(false, "Adresse du serveur à régler");
            return;
        }
        envoyerSuivant();
    }

    function envoyerSuivant() {
        var l = Envois.file();
        if (rang >= l.size()) {
            if (telecharger) {
                telechargerMatchs();
            } else {
                rappel.invoke(!dernierRefuse, bilan());
            }
            return;
        }
        enCours = l[rang]["debut"];
        try {
            Communications.makeWebRequest(Serveur.adresse("/api/montre/comptes-rendus"), l[rang], {
                :method => Communications.HTTP_REQUEST_METHOD_POST,
                :headers => {"Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON},
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            }, method(:surEnvoi));
        } catch (e) {
            rappel.invoke(false, "Envoi impossible");
        }
    }

    function surEnvoi(code, donnees) {
        if (code == 200 || code == 201) {
            Envois.retirer(enCours);
            envoyes += 1;
            dernierRefuse = false;
            envoyerSuivant();
        } else if (Serveur.refuse(code)) {
            rang += 1;
            refuses += 1;
            dernierRefuse = true;
            envoyerSuivant();
        } else {
            rappel.invoke(false, Serveur.messageErreur(code));
        }
    }

    // Ce qu'il est advenu des comptes rendus, une ligne chacun.
    function bilan() {
        var texte = "";
        if (envoyes > 0) {
            texte = Serveur.compter(envoyes, "timeline", "envoyée");
        }
        if (refuses > 0) {
            texte += ((envoyes > 0) ? "\n" : "") + Serveur.compter(refuses, "timeline", "refusée");
        }
        return texte;
    }

    function telechargerMatchs() {
        try {
            Communications.makeWebRequest(Serveur.adresse("/api/montre/matchs"), null, {
                :method => Communications.HTTP_REQUEST_METHOD_GET,
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            }, method(:surMatchs));
        } catch (e) {
            rappel.invoke(false, "Synchronisation impossible");
        }
    }

    function surMatchs(code, donnees) {
        if (code == 200 && donnees instanceof Lang.Dictionary && donnees["matchs"] instanceof Lang.Array) {
            var matchs = donnees["matchs"];
            Envois.noterSynchro(matchs);
            var envois = bilan();
            rappel.invoke(true, Serveur.compter(matchs.size(), "match", "chargé") + ((envois.length() > 0) ? "\n" + envois : ""));
        } else {
            rappel.invoke(false, Serveur.messageErreur(code));
        }
    }
}
