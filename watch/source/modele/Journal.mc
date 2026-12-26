import Toybox.Lang;

// Journal des événements du match, dans l'ordre de saisie.
// Chaque événement est un dictionnaire, pour être sauvegardé tel quel :
//   but      {"type"=>"but", "eq", "num", "min", "ts"}
//   carton   {"type"=>"carton", "eq", "num", "min", "ts", "c"=>"J"|"R"|"B", "motif"}
//   remplacement {"type"=>"remplacement", "eq", "num" (sortant), "entrant", "min", "ts"}
//   blessure {"type"=>"blessure", "eq", "num", "min", "ts", "duree"}
//   tab      {"type"=>"tab", "s0", "s1", "min"=>"TAB", "ts"}  (résultat des tirs au but)
class Journal {

    var liste;

    function initialize() {
        liste = [];
    }

    function ajouter(evenement) {
        liste.add(evenement);
    }

    function dernier() {
        return (liste.size() == 0) ? null : liste[liste.size() - 1];
    }

    function retirerDernier() {
        var e = dernier();
        if (e != null) {
            liste = liste.slice(0, liste.size() - 1);
        }
        return e;
    }

    // Nombre de buts d'une équipe (0 = domicile, 1 = extérieur).
    function score(equipe) {
        var n = 0;
        for (var i = 0; i < liste.size(); i += 1) {
            if (liste[i]["type"].equals("but") && liste[i]["eq"] == equipe) {
                n += 1;
            }
        }
        return n;
    }

    // Nombre d'événements d'un type ("remplacement"…).
    function nombre(type) {
        var n = 0;
        for (var i = 0; i < liste.size(); i += 1) {
            if (liste[i]["type"].equals(type)) {
                n += 1;
            }
        }
        return n;
    }

    // Minute du jaune déjà reçu par ce joueur, ou null.
    function minuteJaune(equipe, numero) {
        for (var i = 0; i < liste.size(); i += 1) {
            var e = liste[i];
            if (e["type"].equals("carton") && e["c"].equals("J") && e["eq"] == equipe && e["num"] == numero) {
                return e["min"];
            }
        }
        return null;
    }

    // Deux lignes pour la timeline : [libellé, détail].
    function decrire(e, equipes) {
        if (e["type"].equals("tab")) {
            // séance arrêtée depuis le menu : il peut ne pas y avoir de vainqueur
            var issue = "sans vainqueur";
            if (e["s0"] != e["s1"]) {
                issue = equipes[(e["s0"] > e["s1"]) ? 0 : 1] + " gagne";
            }
            return ["T.A.B. " + e["s0"].toString() + "-" + e["s1"].toString(), issue];
        }
        var nom = equipes[e["eq"]];
        var min = e["min"] + "'";
        var num = e["num"].toString();
        if (e["type"].equals("but")) {
            return [min + " BUT " + num, nom];
        }
        if (e["type"].equals("carton")) {
            var couleur = "JAUNE";
            if (e["c"].equals("R")) {
                couleur = "ROUGE";
            } else if (e["c"].equals("B")) {
                couleur = "BLANC";
            }
            return [min + " " + couleur + " " + num, nom + " · " + e["motif"] + " " + Motifs.libelle(e["motif"])];
        }
        if (e["type"].equals("remplacement")) {
            return [min + " " + num + " > " + e["entrant"].toString(), nom + " · changement"];
        }
        return [min + " BLESSURE " + num, nom + " · " + Format.court(e["duree"])];
    }
}
