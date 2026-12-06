import Toybox.Lang;

// Le match en cours : états, périodes, événements, exclusions et blessures.
class Match {

    var etat;          // Etat.AVANT, EN_JEU, PAUSE ou TERMINE
    var equipes;       // noms [domicile, extérieur]
    var couleurs;      // couleurs [domicile, extérieur]
    var categorie;     // index (voir Categories)
    var cartonBlanc;   // carton blanc autorisé dans cette catégorie
    var periodes;      // Periode[]
    var debutPause;    // horodatage du début de la mi-temps
    var alertePause;   // vibration des 10 min de pause déjà déclenchée
    var journal;       // Journal
    var exclusions;    // Exclusions
    var blessures;     // Blessures
    var issue;         // null, "enregistree" ou "supprimee" une fois le match terminé
    var message;       // message éphémère affiché sur l'écran principal
    var messageFin;

    function initialize() {
        etat = Etat.AVANT;
        equipes = ["DOMICILE", "EXTÉRIEUR"];
        couleurs = [Couleurs.equipe(0), Couleurs.equipe(4)];
        categorie = 1;
        cartonBlanc = true;
        periodes = [];
        debutPause = null;
        alertePause = false;
        journal = new Journal();
        exclusions = new Exclusions();
        blessures = new Blessures();
        issue = null;
        message = null;
        messageFin = 0;
    }

    // Période en cours ou dernière période jouée, null avant le coup d'envoi.
    function periode() {
        return (periodes.size() == 0) ? null : periodes[periodes.size() - 1];
    }

    // Minute de départ de la prochaine période (0, puis 40 ou 45).
    function prochainDepart() {
        return periodes.size() * Categories.dureePeriode(categorie);
    }

    // Coup d'envoi d'une période (START avant le match ou à la mi-temps).
    function demarrerPeriode(maintenant) {
        var duree = Categories.dureePeriode(categorie);
        var p = new Periode(periodes.size(), prochainDepart(), duree);
        p.demarrer(maintenant);
        periodes.add(p);
        etat = Etat.EN_JEU;
        alertePause = false;
        // les exclusions figées pendant la mi-temps repartent d'ici
        exclusions.derniereMaj = maintenant;
    }

    // Fin de période, depuis le menu. V1 : deux mi-temps, sans prolongations.
    function terminerPeriode(maintenant) {
        exclusions.mettreAJour(maintenant, true);
        periode().terminer(maintenant);
        if (periodes.size() >= 2) {
            etat = Etat.TERMINE;
        } else {
            etat = Etat.PAUSE;
            debutPause = maintenant;
        }
    }

    // Secondes écoulées depuis le début de la mi-temps.
    function dureePause(maintenant) {
        return (debutPause == null) ? 0 : maintenant - debutPause;
    }

    // Minute de jeu au format feuille de match, "MT" pendant la mi-temps.
    function minuteTexte(maintenant) {
        if (etat == Etat.PAUSE) {
            return "MT";
        }
        var p = periode();
        return (p == null) ? "0" : p.minuteTexte(maintenant);
    }

    function score(equipe) {
        return journal.score(equipe);
    }

    function ajouterBut(equipe, numero, maintenant) {
        journal.ajouter({"type" => "but", "eq" => equipe, "num" => numero,
            "min" => minuteTexte(maintenant), "ts" => maintenant});
    }

    // couleur : "J", "R" ou "B". Un carton blanc lance une exclusion temporaire.
    function ajouterCarton(couleur, equipe, numero, motif, maintenant) {
        journal.ajouter({"type" => "carton", "eq" => equipe, "num" => numero, "c" => couleur,
            "motif" => motif, "min" => minuteTexte(maintenant), "ts" => maintenant});
        if (couleur.equals("B")) {
            exclusions.ajouter(equipe, numero, Categories.DUREE_EXCLUSION, maintenant);
        }
    }

    // Remplacement (arbitre central comme assistant) : numéro sortant, numéro entrant.
    function ajouterRemplacement(equipe, sortant, entrant, maintenant) {
        journal.ajouter({"type" => "remplacement", "eq" => equipe, "num" => sortant, "entrant" => entrant,
            "min" => minuteTexte(maintenant), "ts" => maintenant});
    }

    function demarrerBlessure(equipe, numero, maintenant) {
        blessures.demarrer(equipe, numero, minuteTexte(maintenant), maintenant);
    }

    // Arrête un chrono de blessure et le garde dans le journal.
    function arreterBlessure(index, maintenant) {
        var b = blessures.arreter(index, maintenant);
        journal.ajouter({"type" => "blessure", "eq" => b["eq"], "num" => b["num"],
            "min" => b["min"], "ts" => b["debut"], "duree" => b["duree"]});
        return b;
    }

    // Supprime le dernier événement ; un carton blanc annulé supprime son exclusion.
    function annulerDernier() {
        var e = journal.retirerDernier();
        if (e != null && e["type"].equals("carton") && e["c"].equals("B")) {
            exclusions.retirer(e["eq"], e["num"]);
        }
        return e;
    }

    function definirMessage(texte, maintenant) {
        message = texte;
        messageFin = maintenant + 5;
    }

    function messageActif(maintenant) {
        return (message != null && maintenant < messageFin) ? message : null;
    }
}
