import Toybox.Lang;

// Le match en cours : états, périodes, événements, exclusions et blessures,
// prolongations, tirs au but et sprints (V1b).
class Match {

    var etat;          // Etat.AVANT, EN_JEU, PAUSE, TERMINE ou TAB
    var equipes;       // noms [domicile, extérieur]
    var couleurs;      // couleurs [domicile, extérieur]
    var categorie;     // index (voir Categories)
    var duree;         // minutes par période, null = selon la catégorie (40 ou 45)
    var idServeur;     // identifiant du match dans le dashboard, null si créé sur la montre
    var envoi;         // envoi du compte rendu : null, "encours", "envoye" ou "attente" (non sauvegardé)
    var cartonBlanc;   // carton blanc autorisé dans cette catégorie
    var competition;   // Categories.CHAMPIONNAT, COUPE_PROL ou COUPE_TAB
    var role;          // Categories.CENTRAL ou ASSISTANT
    var periodes;      // Periode[] : 2 mi-temps, puis 2 prolongations éventuelles
    var debutPause;    // horodatage du lancement du chrono de pause, null tant qu'il n'est pas lancé
    var finPause;      // horodatage de la fin de la pause, null tant qu'elle dure
    var alertePause;   // vibration des 10 min de pause déjà déclenchée
    var alertePause15; // alerte des 15 min de pause entre les prolongations
    var tab;           // TirsAuBut, null hors séance
    var sprints;       // Sprints
    var journal;       // Journal
    var exclusions;    // Exclusions
    var blessures;     // Blessures
    var issue;         // null, "enregistree" ou "supprimee" une fois le match terminé
    var message;       // message éphémère affiché sur l'écran principal
    var messageFin;

    function initialize() {
        etat = Etat.AVANT;
        equipes = ["DOM", "EXT"];
        couleurs = [Couleurs.equipe(0), Couleurs.equipe(4)];
        categorie = 1;
        duree = null;
        idServeur = null;
        envoi = null;
        cartonBlanc = true;
        competition = Categories.CHAMPIONNAT;
        role = Categories.CENTRAL;
        periodes = [];
        debutPause = null;
        finPause = null;
        alertePause = false;
        alertePause15 = false;
        tab = null;
        sprints = new Sprints();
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

    // Durée d'une période : réglée sur la montre ou dans le dashboard, sinon selon la catégorie.
    function dureePeriode() {
        return (duree == null) ? Categories.dureePeriode(categorie) : duree;
    }

    function assistant() {
        return role == Categories.ASSISTANT;
    }

    // Durée de la prochaine période, en minutes : 40 ou 45, puis 15 en prolongation.
    function prochaineDuree() {
        return (periodes.size() < 2) ? dureePeriode() : Categories.DUREE_PROLONGATION;
    }

    // Minute de départ de la prochaine période : 0, 45, puis 90 et 105 (80 et 95 en U15).
    function prochainDepart() {
        var n = periodes.size();
        var d = dureePeriode();
        if (n <= 2) {
            return n * d;
        }
        return 2 * d + (n - 2) * Categories.DUREE_PROLONGATION;
    }

    // Coup d'envoi d'une période (START avant le match ou après une pause).
    function demarrerPeriode(maintenant) {
        var p = new Periode(periodes.size(), prochainDepart(), prochaineDuree());
        p.demarrer(maintenant);
        periodes.add(p);
        etat = Etat.EN_JEU;
        alertePause = false;
        alertePause15 = false;
        finPause = null;
        // les exclusions figées pendant la pause repartent d'ici
        exclusions.derniereMaj = maintenant;
    }

    // Pause en cours : 1 = mi-temps, 2 = avant les prolongations, 3 = entre les prolongations.
    function typePause() {
        return periodes.size();
    }

    // État qui suit la période en cours, d'après la compétition et le score.
    // En assistant, le score n'est pas saisi : pas de tirs au but, et les
    // prolongations sont confirmées à part (voir MenuPrincipal).
    function etatSuivant() {
        var n = periodes.size();
        if (n == 1 || n == 3) {
            return Etat.PAUSE;
        }
        var egalite = score(0) == score(1);
        if (n == 2) {
            if (competition == Categories.COUPE_PROL && (egalite || assistant())) {
                return Etat.PAUSE;
            }
            if (competition == Categories.COUPE_TAB && egalite && !assistant()) {
                return Etat.TAB;
            }
            return Etat.TERMINE;
        }
        return (egalite && !assistant()) ? Etat.TAB : Etat.TERMINE;
    }

    // Fin de période, depuis le menu.
    function terminerPeriode(maintenant) {
        terminerPeriodeVers(maintenant, etatSuivant());
    }

    function terminerPeriodeVers(maintenant, suivant) {
        exclusions.mettreAJour(maintenant, true);
        periode().terminer(maintenant);
        sprints.cloturer(maintenant);
        etat = suivant;
        if (etat == Etat.PAUSE) {
            // le chrono de pause attend que l'arbitre le lance (START)
            debutPause = null;
            finPause = null;
            alertePause = false;
            alertePause15 = false;
        } else if (etat == Etat.TAB) {
            tab = new TirsAuBut();
        }
    }

    // Fin de la séance de tirs au but : résultat gardé dans le journal.
    function terminerTAB(maintenant) {
        journal.ajouter({"type" => "tab", "s0" => tab.score(0), "s1" => tab.score(1),
            "min" => "TAB", "ts" => maintenant});
        etat = Etat.TERMINE;
    }

    // Secondes écoulées depuis le début de la pause.
    // Arrêtée (figée) une fois la pause terminée.
    function dureePause(maintenant) {
        if (debutPause == null) {
            return 0;
        }
        return ((finPause != null) ? finPause : maintenant) - debutPause;
    }

    // Chaque chrono se lance à la main : 1re période, mi-temps, 2e période.
    function pauseLancee() {
        return debutPause != null;
    }

    // Lancement du chrono de pause (START).
    function lancerPause(maintenant) {
        debutPause = maintenant;
    }

    // Fin de la pause (START + validation) : le chrono de pause s'arrête,
    // la période suivante attend son coup d'envoi (START).
    function terminerPause(maintenant) {
        finPause = maintenant;
    }

    // Pause terminée, coup d'envoi de la période suivante pas encore donné.
    function attenteReprise() {
        return etat == Etat.PAUSE && finPause != null;
    }

    // Minute de jeu au format feuille de match. Pendant une pause, minute de
    // la reprise (45, 90, 105) : un changement à la mi-temps est noté à la 45e.
    function minuteTexte(maintenant) {
        if (etat == Etat.PAUSE) {
            return prochainDepart().toString();
        }
        if (etat == Etat.TAB) {
            return "TAB";
        }
        var p = periode();
        return (p == null) ? "0" : p.minuteTexte(maintenant);
    }

    function score(equipe) {
        return journal.score(equipe);
    }

    // minute : relevée à l'ouverture de la saisie (minuteTexte), pas à la validation.
    function ajouterBut(equipe, numero, minute, maintenant) {
        journal.ajouter({"type" => "but", "eq" => equipe, "num" => numero,
            "min" => minute, "ts" => maintenant});
    }

    // couleur : "J", "R" ou "B". Un carton blanc lance une exclusion temporaire.
    function ajouterCarton(couleur, equipe, numero, motif, minute, maintenant) {
        journal.ajouter({"type" => "carton", "eq" => equipe, "num" => numero, "c" => couleur,
            "motif" => motif, "min" => minute, "ts" => maintenant});
        if (couleur.equals("B")) {
            exclusions.ajouter(equipe, numero, Categories.DUREE_EXCLUSION, maintenant);
        }
    }

    // Remplacement (arbitre central comme assistant) : numéro sortant, numéro entrant.
    function ajouterRemplacement(equipe, sortant, entrant, minute, maintenant) {
        journal.ajouter({"type" => "remplacement", "eq" => equipe, "num" => sortant, "entrant" => entrant,
            "min" => minute, "ts" => maintenant});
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

    // Chronos de blessure arrivés à 1 min : arrêtés et gardés dans le journal
    // (durée 1:00). Renvoie les blessures terminées.
    function terminerBlessures(maintenant) {
        var finies = [];
        var i = 0;
        while (i < blessures.liste.size()) {
            var b = blessures.liste[i];
            if (blessures.duree(b, maintenant) >= Categories.DUREE_BLESSURE) {
                finies.add(arreterBlessure(i, b["debut"] + Categories.DUREE_BLESSURE));
            } else {
                i += 1;
            }
        }
        return finies;
    }

    // Dernier remplacement saisi (écran principal du mode assistant), ou null.
    function dernierRemplacement() {
        var l = journal.liste;
        for (var i = l.size() - 1; i >= 0; i -= 1) {
            if (l[i]["type"].equals("remplacement")) {
                return l[i];
            }
        }
        return null;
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
