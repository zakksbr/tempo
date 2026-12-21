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
}

// Une synchronisation ou un envoi : envoie la file des comptes rendus,
// puis (synchronisation) télécharge les matchs à venir.
// rappel(ok, message) à la fin.
class Transfert {

    var rappel;
    var telecharger;
    var envoyes;
    var charges;

    function initialize(methode, avecTelechargement) {
        rappel = methode;
        telecharger = avecTelechargement;
        envoyes = 0;
        charges = 0;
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
        if (l.size() == 0) {
            if (telecharger) {
                telechargerMatchs();
            } else {
                rappel.invoke(true, "Timeline envoyée");
            }
            return;
        }
        try {
            Communications.makeWebRequest(Serveur.adresse("/api/montre/comptes-rendus"), l[0], {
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
            Envois.retirerPremier();
            envoyes += 1;
            envoyerSuivant();
        } else {
            rappel.invoke(false, Serveur.messageErreur(code));
        }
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
            charges = matchs.size();
            var message = charges.toString() + " match" + ((charges > 1) ? "s" : "") + " chargé" + ((charges > 1) ? "s" : "");
            if (envoyes > 0) {
                message += "\n" + envoyes.toString() + " timeline" + ((envoyes > 1) ? "s" : "") + " envoyée" + ((envoyes > 1) ? "s" : "");
            }
            rappel.invoke(true, message);
        } else {
            rappel.invoke(false, Serveur.messageErreur(code));
        }
    }
}
