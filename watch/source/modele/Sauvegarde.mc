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
            Application.Storage.setValue(CLE, versDict(match));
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
        if (!Sauvegarde.lisible(d)) {
            return null;
        }
        return depuisDict(d);
    }

    // Les champs indispensables à depuisDict ont le bon type.
    function lisible(d) {
        if (!(d instanceof Lang.Dictionary) || !(d["etat"] instanceof Lang.Number)
            || d["etat"] < Etat.AVANT || d["etat"] > Etat.TAB) {
            return false;
        }
        if (d["etat"] == Etat.TAB && !(d["tab"] instanceof Lang.Dictionary)) {
            return false;
        }
        var listes = ["periodes", "journal", "exclusions", "blessures"];
        for (var i = 0; i < listes.size(); i += 1) {
            if (!(d[listes[i]] instanceof Lang.Array)) {
                return false;
            }
        }
        if (!(d["equipes"] instanceof Lang.Array) || d["equipes"].size() != 2
            || !(d["couleurs"] instanceof Lang.Array) || d["couleurs"].size() != 2) {
            return false;
        }
        var periodes = d["periodes"];
        for (var j = 0; j < periodes.size(); j += 1) {
            if (!(periodes[j] instanceof Lang.Dictionary)) {
                return false;
            }
        }
        return true;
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
        var nouvelle = [versArchive(match, Time.now().value())];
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

    // Ce qu'il faut pour relire la timeline : équipes, couleurs, événements.
    function versArchive(m, date) {
        return {"date" => date, "equipes" => m.equipes, "couleurs" => m.couleurs,
            "journal" => m.journal.liste};
    }

    // Match téléchargé depuis le dashboard (GET /api/montre/matchs, format compact).
    // Valeur manquante : valeur par défaut, comme pour un nouveau match.
    function depuisServeur(d) {
        var m = new Match();
        m.idServeur = d["id"];
        m.equipes = [Format.abreviation(d["dom"], "DOM"), Format.abreviation(d["ext"], "EXT")];
        m.couleurs = [Couleurs.equipe(d["cdom"]), Couleurs.equipe(d["cext"])];
        m.competition = (d["comp"] == null) ? Categories.CHAMPIONNAT : d["comp"];
        m.categorie = (d["cat"] == null) ? 1 : d["cat"];
        m.duree = d["duree"];
        m.cartonBlanc = (d["blanc"] != false);
        m.role = (d["role"] == null) ? Categories.CENTRAL : d["role"];
        return m;
    }

    function depuisArchive(d) {
        var m = new Match();
        m.etat = Etat.TERMINE;
        m.equipes = d["equipes"];
        m.couleurs = d["couleurs"];
        m.journal.liste = d["journal"];
        return m;
    }

    function versDict(m) {
        var periodes = [];
        for (var i = 0; i < m.periodes.size(); i += 1) {
            var p = m.periodes[i];
            periodes.add({
                "type" => p.type, "depart" => p.minuteDepart, "duree" => p.duree,
                "debut" => p.debut, "fin" => p.fin,
                "cumul" => p.arrets.cumul, "arret" => p.arrets.debut,
                "tap" => p.taPropose, "ta" => p.taAnnonce,
                "a10" => p.alerte10, "areg" => p.alerteReg, "ata" => p.alerteTA
            });
        }
        return {
            "etat" => m.etat, "equipes" => m.equipes, "couleurs" => m.couleurs,
            "categorie" => m.categorie, "blanc" => m.cartonBlanc,
            "competition" => m.competition, "role" => m.role,
            "duree" => m.duree, "idServeur" => m.idServeur,
            "periodes" => periodes, "pause" => m.debutPause, "fpause" => m.finPause, "apause" => m.alertePause,
            "apause15" => m.alertePause15,
            "tab" => (m.tab == null) ? null : {"premier" => m.tab.premier, "tirs" => m.tab.tirs},
            "sprints" => m.sprints.liste, "sprint" => m.sprints.enCours, "dist" => m.sprints.derniereDistance,
            "journal" => m.journal.liste,
            "exclusions" => m.exclusions.liste, "exclMaj" => m.exclusions.derniereMaj,
            "blessures" => m.blessures.liste, "issue" => m.issue
        };
    }

    function depuisDict(d) {
        var m = new Match();
        m.etat = d["etat"];
        m.equipes = d["equipes"];
        m.couleurs = d["couleurs"];
        m.categorie = d["categorie"];
        m.cartonBlanc = d["blanc"];
        m.debutPause = d["pause"];
        m.finPause = d["fpause"];
        m.alertePause = d["apause"];
        // champs ajoutés en V1b : absents d'une sauvegarde V1a
        m.competition = (d["competition"] == null) ? Categories.CHAMPIONNAT : d["competition"];
        m.role = (d["role"] == null) ? Categories.CENTRAL : d["role"];
        m.duree = d["duree"];
        m.idServeur = d["idServeur"];
        m.alertePause15 = (d["apause15"] == true);
        var t = d["tab"];
        if (t != null) {
            m.tab = new TirsAuBut();
            m.tab.premier = t["premier"];
            m.tab.tirs = t["tirs"];
        }
        if (d["sprints"] != null) {
            m.sprints.liste = d["sprints"];
            m.sprints.enCours = d["sprint"];
            m.sprints.derniereDistance = (d["dist"] == null) ? 0.0 : d["dist"];
        }
        m.journal.liste = d["journal"];
        m.exclusions.liste = d["exclusions"];
        m.exclusions.derniereMaj = d["exclMaj"];
        m.blessures.liste = d["blessures"];
        m.issue = d["issue"];
        var periodes = d["periodes"];
        for (var i = 0; i < periodes.size(); i += 1) {
            var x = periodes[i];
            var p = new Periode(x["type"], x["depart"], x["duree"]);
            p.debut = x["debut"];
            p.fin = x["fin"];
            p.arrets.cumul = x["cumul"];
            p.arrets.debut = x["arret"];
            p.taPropose = x["tap"];
            p.taAnnonce = x["ta"];
            p.alerte10 = x["a10"];
            p.alerteReg = x["areg"];
            p.alerteTA = x["ata"];
            m.periodes.add(p);
        }
        return m;
    }
}
