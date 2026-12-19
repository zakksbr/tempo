import Toybox.Lang;

// Séance de tirs au but (V1b, maquette 08) : un appui par tir, marqué ou raté.
// Les équipes alternent à partir de celle qui commence.
// Nombre de tirs de la série : Categories.TAB_SERIE (constante de module,
// lisible aussi depuis les vues).
class TirsAuBut {

    var premier;   // équipe qui tire en premier (0 ou 1), null tant qu'elle n'est pas choisie
    var tirs;      // [{"eq", "ok"}] dans l'ordre

    function initialize() {
        premier = null;
        tirs = [];
    }

    // Équipe qui doit tirer maintenant.
    function equipeAuTir() {
        if (premier == null) {
            return null;
        }
        return (tirs.size() % 2 == 0) ? premier : 1 - premier;
    }

    function tirer(marque) {
        tirs.add({"eq" => equipeAuTir(), "ok" => marque});
    }

    // Retire le dernier tir et le renvoie, ou null.
    function annulerDernier() {
        if (tirs.size() == 0) {
            return null;
        }
        var t = tirs[tirs.size() - 1];
        tirs = tirs.slice(0, tirs.size() - 1);
        return t;
    }

    function nombre(equipe) {
        var n = 0;
        for (var i = 0; i < tirs.size(); i += 1) {
            if (tirs[i]["eq"] == equipe) {
                n += 1;
            }
        }
        return n;
    }

    function score(equipe) {
        var n = 0;
        for (var i = 0; i < tirs.size(); i += 1) {
            if (tirs[i]["eq"] == equipe && tirs[i]["ok"]) {
                n += 1;
            }
        }
        return n;
    }

    // Résultats d'une équipe : [true, false, …] dans l'ordre de ses tirs.
    function resultats(equipe) {
        var r = [];
        for (var i = 0; i < tirs.size(); i += 1) {
            if (tirs[i]["eq"] == equipe) {
                r.add(tirs[i]["ok"]);
            }
        }
        return r;
    }

    // Tirs qu'il reste au moins à l'équipe : jusqu'à 5, puis de quoi finir le tour en cours.
    function restants(equipe) {
        var n = nombre(equipe);
        var autre = nombre(1 - equipe);
        var r = Categories.TAB_SERIE - n;
        if (autre - n > r) {
            r = autre - n;
        }
        return (r < 0) ? 0 : r;
    }

    // Équipe gagnante dès que l'autre ne peut plus la rattraper, sinon null.
    function vainqueur() {
        for (var e = 0; e < 2; e += 1) {
            if (score(e) > score(1 - e) + restants(1 - e)) {
                return e;
            }
        }
        return null;
    }
}
