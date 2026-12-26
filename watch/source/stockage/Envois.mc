import Toybox.Application;
import Toybox.Lang;
import Toybox.Time;

// Ce qui attend sur la montre entre deux synchronisations :
//   - comptes rendus des matchs terminés, gardés tant qu'ils ne sont pas partis ;
//   - matchs à venir téléchargés, utilisables sans téléphone.
// Une écriture refusée (plus de 32 Ko par valeur) ne doit jamais arrêter
// l'appli ; la file garde alors moins de comptes rendus.
module Envois {

    const CLE_FILE = "envois";
    const CLE_MATCHS = "matchsCharges";
    const CLE_SYNCHRO = "derniereSynchro";
    const TAILLE_FILE = 5;

    function file() {
        var l = Application.Storage.getValue(CLE_FILE);
        return (l instanceof Lang.Array) ? l : [];
    }

    // Écrit la file ; trop grosse, les comptes rendus les plus anciens sont abandonnés.
    function ecrireFile(l) {
        while (true) {
            try {
                Application.Storage.setValue(CLE_FILE, l);
                return;
            } catch (e) {
                if (l.size() == 0) {
                    return;
                }
                l = l.slice(1, null);
            }
        }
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
        Envois.ecrireFile(l);
    }

    // Compte rendu reçu par le serveur, désigné par son coup d'envoi : deux synchronisations
    // lancées coup sur coup ne retirent pas un autre match à sa place.
    function retirer(debut) {
        var restants = [];
        var l = file();
        for (var i = 0; i < l.size(); i += 1) {
            if (l[i]["debut"] != debut) {
                restants.add(l[i]);
            }
        }
        Envois.ecrireFile(restants);
    }

    // Matchs à venir gardés sur la montre (format compact du serveur).
    function matchsCharges() {
        var l = Application.Storage.getValue(CLE_MATCHS);
        return (l instanceof Lang.Array) ? l : [];
    }

    function ecrireMatchs(l) {
        try {
            Application.Storage.setValue(CLE_MATCHS, l);
        } catch (e) {
        }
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
        Envois.ecrireMatchs(restants);
    }

    // Synchronisation réussie : matchs à venir remplacés, date retenue.
    function noterSynchro(matchs) {
        Envois.ecrireMatchs(matchs);
        try {
            Application.Storage.setValue(CLE_SYNCHRO, Time.now().value());
        } catch (e) {
        }
    }

    function derniereSynchro() {
        return Application.Storage.getValue(CLE_SYNCHRO);
    }
}
