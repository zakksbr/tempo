import Toybox.Application;
import Toybox.Lang;
import Toybox.Time;

// Sauvegarde du match sur la montre après chaque saisie (BNF-04) :
// si l'appli se ferme, le match reprend où il en était.
// Une écriture refusée (valeur de plus de 32 Ko, stockage plein) ou une
// sauvegarde illisible ne doit jamais arrêter l'appli : erreurs ignorées.
module Sauvegarde {

    const CLE = "match";
    const CLE_HISTORIQUE = "historique";
    const TAILLE_HISTORIQUE = 5;   // derniers matchs gardés sur la montre

    function enregistrer(match) {
        try {
            Application.Storage.setValue(CLE, Serialisation.versDict(match));
        } catch (e) {
        }
    }

    // null si rien n'est sauvegardé, ou si la sauvegarde est illisible
    // (format inattendu) : un nouveau match démarre au lieu d'un plantage
    // à chaque ouverture de l'appli.
    function charger() {
        var d = null;
        try {
            d = Application.Storage.getValue(CLE);
        } catch (e) {
            return null;
        }
        if (!Serialisation.lisible(d)) {
            return null;
        }
        return Serialisation.depuisDict(d);
    }

    function effacer() {
        try {
            Application.Storage.deleteValue(CLE);
        } catch (e) {
        }
    }

    // Matchs terminés : timeline gardée après l'enregistrement (ou la
    // suppression) de l'activité, du plus récent au plus ancien.
    // Trop gros pour une seule valeur : on garde moins de matchs.
    function archiver(match) {
        var liste = historique();
        var nouvelle = [Serialisation.versArchive(match, Time.now().value())];
        for (var i = 0; i < liste.size() && i < TAILLE_HISTORIQUE - 1; i += 1) {
            nouvelle.add(liste[i]);
        }
        while (nouvelle.size() > 0) {
            try {
                Application.Storage.setValue(CLE_HISTORIQUE, nouvelle);
                return;
            } catch (e) {
                nouvelle = nouvelle.slice(0, nouvelle.size() - 1);
            }
        }
    }

    function historique() {
        var l = Application.Storage.getValue(CLE_HISTORIQUE);
        return (l instanceof Lang.Array) ? l : [];
    }
}
