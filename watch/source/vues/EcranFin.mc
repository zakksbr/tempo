import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time;

// Fin du match (maquettes 05.5 et 08.4) : score ou changements, tirs au but,
// sprints, enregistrement de l'activité et envoi de la timeline.
module EcranFin {

    function dessiner(dc, match) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Dessin.texte(dc, w / 2, h * 30 / 100, Graphics.FONT_XTINY, "MATCH TERMINÉ", Couleurs.GRIS);
        if (match.assistant()) {
            Dessin.texte(dc, w / 2, h / 2, Graphics.FONT_SMALL,
                match.journal.nombre("remplacement").toString() + " changements", Graphics.COLOR_WHITE);
        } else {
            Dessin.ligneScore(dc, match, h / 2, true);
        }
        Dessin.texte(dc, w / 2, h * 59 / 100, Graphics.FONT_XTINY, details(match), Couleurs.GRIS);
        if (match.issue == null) {
            dessinerQuestion(dc, match);
        } else {
            dessinerIssue(dc, match);
        }
    }

    // "t.a.b. 4-3 · 12 sprints"
    function details(match) {
        var sprints = match.sprints.nombre().toString() + " sprints";
        if (match.assistant() || match.tab == null || match.tab.premier == null) {
            return sprints;
        }
        return "t.a.b. " + match.tab.score(0).toString() + "-" + match.tab.score(1).toString() + " · " + sprints;
    }

    function dessinerQuestion(dc, match) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Dessin.texte(dc, w / 2, h * 70 / 100, Graphics.FONT_SMALL, "Enregistrer ?", Graphics.COLOR_WHITE);
        Dessin.coche(dc);
        Dessin.croix(dc);
        var message = match.messageActif(Time.now().value());
        Dessin.texte(dc, w / 2, h * 81 / 100, Graphics.FONT_XTINY,
            (message != null) ? message : "DOWN : timeline", (message != null) ? Couleurs.ORANGE : Couleurs.GRIS);
    }

    // Activité enregistrée ou supprimée, puis envoi de la timeline (maquette 10.6).
    function dessinerIssue(dc, match) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Dessin.texte(dc, w / 2, h * 67 / 100, Graphics.FONT_SMALL,
            match.issue.equals("enregistree") ? "Activité enregistrée" : "Activité supprimée", Couleurs.VERT);
        var envoi = etatEnvoi(match);
        Dessin.texte(dc, w / 2, h * 76 / 100, Graphics.FONT_XTINY, envoi[0], envoi[1]);
        Dessin.texte(dc, w / 2, h * 85 / 100, Graphics.FONT_XTINY, "DOWN : timeline", Couleurs.GRIS);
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
