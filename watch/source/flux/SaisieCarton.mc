import Toybox.Lang;
import Toybox.Time;

// Saisie d'un carton (maquette 03) : couleur, équipe, numéro, motif.
// Carton blanc : pas d'étape motif, décompte de 10 min.
// Second jaune pour le même joueur : la montre propose le rouge (E11).
class SaisieCarton {

    var minute;
    var couleur;   // "J", "R" ou "B"
    var equipe;
    var numero;

    function initialize() {
        minute = null;
        couleur = null;
        equipe = null;
        numero = null;
    }

    function demarrer() {
        var match = getApp().match;
        minute = match.minuteTexte(Time.now().value());
        var options = [
            ["J", "Jaune", null, Couleurs.JAUNE],
            ["R", "Rouge", null, Couleurs.ROUGE]
        ];
        if (match.cartonBlanc) {
            options.add(["B", "Blanc", null, 0xFFFFFF]);
        }
        Choix.afficher("CARTON · " + minute + "'", options, method(:surCouleur), false);
    }

    function surCouleur(id) {
        couleur = id;
        Choix.equipes(nomCouleur() + " · ÉQUIPE", getApp().match, method(:surEquipe), true);
    }

    function surEquipe(id) {
        equipe = id;
        NumeroPicker.afficher(getApp().match.equipes[equipe] + " · NUMÉRO", method(:surNumero));
    }

    function surNumero(n) {
        numero = n;
        var match = getApp().match;
        if (couleur.equals("B")) {
            enregistrer(Motifs.BLANC);
            return;
        }
        if (couleur.equals("J")) {
            var minuteJaune = match.journal.minuteJaune(equipe, numero);
            if (minuteJaune != null) {
                Confirmer.demander(numero.toString() + " " + match.equipes[equipe] + "\ndéjà averti à " + minuteJaune + "'",
                    "Rouge pour second avertissement ?", method(:surSecondJaune), true);
                return;
            }
        }
        afficherMotifs();
    }

    function surSecondJaune(oui) {
        if (oui) {
            couleur = "R";
            enregistrer(Motifs.SECOND_JAUNE);
        } else {
            afficherMotifs();
        }
    }

    function afficherMotifs() {
        var liste = couleur.equals("J") ? Motifs.avertissements() : Motifs.exclusions();
        var options = [];
        for (var i = 0; i < liste.size(); i += 1) {
            options.add([liste[i][0], liste[i][0] + " " + liste[i][1], null, null]);
        }
        Choix.afficher("MOTIF · " + nomCouleur(), options, method(:enregistrer), true);
    }

    function enregistrer(motif) {
        var app = getApp();
        var match = app.match;
        match.ajouterCarton(couleur, equipe, numero, motif, Time.now().value());
        match.journal.dernier()["min"] = minute;
        app.sauvegarder();
        var carte = Couleurs.JAUNE;
        if (couleur.equals("R")) {
            carte = Couleurs.ROUGE;
        } else if (couleur.equals("B")) {
            carte = 0xFFFFFF;
        }
        var detail = minute + "' · " + motif + " " + Motifs.libelle(motif);
        if (couleur.equals("B")) {
            detail = minute + "' · exclusion 10:00";
        }
        Toast.afficher(numero.toString() + " " + match.equipes[equipe], detail, carte);
    }

    function nomCouleur() {
        if (couleur.equals("R")) {
            return "ROUGE";
        }
        if (couleur.equals("B")) {
            return "BLANC";
        }
        return "JAUNE";
    }
}
