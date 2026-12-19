import Toybox.Application;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.Time;

// Échanges avec le serveur, via l'appli Garmin Connect de l'iPhone (Tailscale actif).
//   - comptes rendus des matchs terminés : file d'attente sur la montre, envoyés
//     juste après le match puis à chaque synchronisation tant qu'ils ne sont pas partis ;
//   - matchs à venir : téléchargés à la synchronisation et gardés sur la montre.
// Adresse du serveur : réglage "serveur" (resources/settings/serveur.xml, non versionné).
module Envois {

    const CLE_FILE = "envois";
    const CLE_MATCHS = "matchsCharges";
    const CLE_SYNCHRO = "derniereSynchro";
    const TAILLE_FILE = 5;

    function file() {
        var l = Application.Storage.getValue(CLE_FILE);
        return (l == null) ? [] : l;
    }

    function nombre() {
        return file().size();
    }

    function ajouter(rapport) {
        var l = file();
        l.add(rapport);
        if (l.size() > TAILLE_FILE) {
            l = l.slice(l.size() - TAILLE_FILE, null);
        }
        Application.Storage.setValue(CLE_FILE, l);
    }

    function retirerPremier() {
        var l = file();
        if (l.size() > 0) {
            Application.Storage.setValue(CLE_FILE, l.slice(1, null));
        }
    }

    // Matchs à venir gardés sur la montre (format compact du serveur).
    function matchsCharges() {
        var l = Application.Storage.getValue(CLE_MATCHS);
        return (l == null) ? [] : l;
    }

    // Match joué : il disparaît des matchs chargés sans attendre la synchronisation.
    function retirerCharge(id) {
        if (id == null) {
            return;
        }
        var restants = [];
        var l = matchsCharges();
        for (var i = 0; i < l.size(); i += 1) {
            if (l[i]["id"] != id) {
                restants.add(l[i]);
            }
        }
        Application.Storage.setValue(CLE_MATCHS, restants);
    }

    function derniereSynchro() {
        return Application.Storage.getValue(CLE_SYNCHRO);
    }

    // Réglage "serveur" (resources/settings/serveur.xml, non versionné), null s'il n'existe pas.
    function serveur() {
        try {
            return Application.Properties.getValue("serveur");
        } catch (e) {
            return null;
        }
    }

    function adresse(chemin) {
        var base = serveur();
        if (base == null) {
            return null;
        }
        if (base.length() > 0 && base.substring(base.length() - 1, base.length()).equals("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base + chemin;
    }

    function adresseReglee() {
        var base = serveur();
        return base != null && base.find("https://") == 0 && base.find("MACHINE.TAILNET") == null;
    }

    // Message affiché selon le code de réponse de makeWebRequest.
    function messageErreur(code) {
        if (code == -104) {
            return "Téléphone non connecté";
        }
        if (code < 0) {
            return "Serveur injoignable (Tailscale ?) " + code.toString();
        }
        return "Erreur du serveur " + code.toString();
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
        if (!Envois.adresseReglee()) {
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
        Communications.makeWebRequest(Envois.adresse("/api/montre/comptes-rendus"), l[0], {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => {"Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON},
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        }, method(:surEnvoi));
    }

    function surEnvoi(code, donnees) {
        if (code == 200 || code == 201) {
            Envois.retirerPremier();
            envoyes += 1;
            envoyerSuivant();
        } else {
            rappel.invoke(false, Envois.messageErreur(code));
        }
    }

    function telechargerMatchs() {
        Communications.makeWebRequest(Envois.adresse("/api/montre/matchs"), null, {
            :method => Communications.HTTP_REQUEST_METHOD_GET,
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        }, method(:surMatchs));
    }

    function surMatchs(code, donnees) {
        if (code == 200 && donnees != null && donnees["matchs"] != null) {
            var matchs = donnees["matchs"];
            Application.Storage.setValue(Envois.CLE_MATCHS, matchs);
            Application.Storage.setValue(Envois.CLE_SYNCHRO, Time.now().value());
            charges = matchs.size();
            var message = charges.toString() + " match" + ((charges > 1) ? "s" : "") + " chargé" + ((charges > 1) ? "s" : "");
            if (envoyes > 0) {
                message += " · " + envoyes.toString() + " timeline" + ((envoyes > 1) ? "s" : "") + " envoyée" + ((envoyes > 1) ? "s" : "");
            }
            rappel.invoke(true, message);
        } else {
            rappel.invoke(false, Envois.messageErreur(code));
        }
    }
}
