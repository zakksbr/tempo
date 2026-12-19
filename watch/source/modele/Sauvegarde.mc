import Toybox.Application;
import Toybox.Lang;
import Toybox.Time;

// Sauvegarde du match sur la montre après chaque saisie (BNF-04) :
// si l'appli se ferme, le match reprend où il en était.
module Sauvegarde {

    const CLE = "match";
    const CLE_HISTORIQUE = "historique";
    const TAILLE_HISTORIQUE = 5;   // derniers matchs gardés sur la montre

    function enregistrer(match) {
        Application.Storage.setValue(CLE, versDict(match));
    }

    function charger() {
        var d = Application.Storage.getValue(CLE);
        if (d == null) {
            return null;
        }
        return depuisDict(d);
    }

    function effacer() {
        Application.Storage.deleteValue(CLE);
    }

    // Matchs terminés : timeline gardée après l'enregistrement (ou la
    // suppression) de l'activité, du plus récent au plus ancien.
    function archiver(match) {
        var liste = historique();
        var nouvelle = [versArchive(match, Time.now().value())];
        for (var i = 0; i < liste.size() && i < TAILLE_HISTORIQUE - 1; i += 1) {
            nouvelle.add(liste[i]);
        }
        Application.Storage.setValue(CLE_HISTORIQUE, nouvelle);
    }

    function historique() {
        var l = Application.Storage.getValue(CLE_HISTORIQUE);
        return (l == null) ? [] : l;
    }

    // Ce qu'il faut pour relire la timeline : équipes, couleurs, événements.
    function versArchive(m, date) {
        return {"date" => date, "equipes" => m.equipes, "couleurs" => m.couleurs,
            "journal" => m.journal.liste};
    }

    // Match téléchargé depuis le dashboard (GET /api/montre/matchs, format compact).
    function depuisServeur(d) {
        var m = new Match();
        m.idServeur = d["id"];
        m.equipes = [d["dom"], d["ext"]];
        m.couleurs = [Couleurs.equipe(d["cdom"]), Couleurs.equipe(d["cext"])];
        m.competition = d["comp"];
        m.categorie = d["cat"];
        m.duree = d["duree"];
        m.cartonBlanc = (d["blanc"] == true);
        m.role = d["role"];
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
