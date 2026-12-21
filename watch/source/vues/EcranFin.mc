import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time;

// Fin du match (maquettes 05.5 et 08.4) : score ou changements, tirs au but,
// sprints, enregistrement de l'activité et envoi de la timeline.
module EcranFin {

    function dessiner(dc, match) {
        Dessin.ligneLarge(dc, 52, 36, "Terminé", Couleurs.GRIS);
        if (match.issue == null) {
            dessinerQuestion(dc);
        } else {
            dessinerIssue(dc, match);
        }
        if (match.assistant()) {
            Dessin.ligneLarge(dc, 288, 46, nombreChangements(match), Graphics.COLOR_WHITE);
        } else {
            Dessin.affiche(dc, match, 288, match.score(0).toString() + " - " + match.score(1).toString());
        }
        var message = match.messageActif(Time.now().value());
        Dessin.ligneLarge(dc, 345, 26, (message != null) ? message : "DOWN : timeline",
            (message != null) ? Couleurs.ORANGE : Couleurs.GRIS);
        dessinerDetails(dc, match, (match.issue == null) ? 190 : 215);
    }

    function nombreChangements(match) {
        var n = match.journal.nombre("remplacement");
        return n.toString() + ((n > 1) ? " changements" : " changement");
    }

    // Tirs au but s'il y en a eu, puis sprints.
    function dessinerDetails(dc, match, y) {
        var sprints = match.sprints.nombre().toString() + " sprints";
        if (match.assistant() || match.tab == null || match.tab.premier == null) {
            Dessin.ligneLarge(dc, y, 32, sprints, Couleurs.GRIS);
            return;
        }
        Dessin.ligneLarge(dc, y - 18, 36,
            "t.a.b. " + match.tab.score(0).toString() + "-" + match.tab.score(1).toString(), Graphics.COLOR_WHITE);
        Dessin.ligneLarge(dc, y + 20, 30, sprints, Couleurs.GRIS);
    }

    function dessinerQuestion(dc) {
        Dessin.texte(dc, 172, 116, Polices.gras(44), "Enregistrer ?", Graphics.COLOR_WHITE);
        Dessin.coche(dc, 116);
        Dessin.croix(dc, 222);
    }

    // Activité enregistrée ou supprimée, puis envoi de la timeline (maquette 10.6).
    function dessinerIssue(dc, match) {
        Dessin.ligneLarge(dc, 105, 38,
            match.issue.equals("enregistree") ? "Activité enregistrée" : "Activité supprimée", Couleurs.VERT);
        var envoi = etatEnvoi(match);
        Dessin.ligneLarge(dc, 148, 28, envoi[0], envoi[1]);
    }

    // [texte, couleur]
    function etatEnvoi(match) {
        if (match.envoi == null) {
            return ["", Couleurs.GRIS];
        }
        if (match.envoi.equals("envoye")) {
            return ["Timeline envoyée", Couleurs.VERT];
        }
        if (match.envoi.equals("attente")) {
            return ["Timeline en attente de synchro", Couleurs.ORANGE];
        }
        return ["Envoi de la timeline…", Couleurs.GRIS];
    }
}
