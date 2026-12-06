import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

// Écran principal (maquette 01 et 02) : trois champs séparés par des traits.
//   haut   : période + arrêts (ou arrêt en cours, ou fin du temps additionnel)
//   milieu : chrono cumulé, qui ne s'arrête jamais
//   bas    : score, puis exclusions et blessures en cours
// Il affiche aussi la proposition de temps additionnel et la fin du match.
class MainView extends WatchUi.View {

    function initialize() {
        View.initialize();
    }

    function onUpdate(dc) {
        var app = getApp();
        var match = app.match;
        var maintenant = Time.now().value();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();

        if (match.etat == Etat.TERMINE) {
            dessinerFin(dc, match);
            return;
        }
        var p = match.periode();
        if (match.etat == Etat.EN_JEU && p.taEnAttente()) {
            dessinerTempsAdditionnel(dc, p, maintenant);
            return;
        }
        var h = dc.getHeight();
        var y1 = h * 31 / 100;
        var y2 = h * 70 / 100;
        dessinerHaut(dc, app, match, p, maintenant, y1);
        Dessin.trait(dc, y1);
        dessinerChrono(dc, match, p, maintenant, (y1 + y2) / 2);
        Dessin.trait(dc, y2);
        dessinerBas(dc, match, maintenant, y2);
    }

    // Champ du haut : deux petits champs, ou bandeau orange pendant un arrêt.
    function dessinerHaut(dc, app, match, p, maintenant, y1) {
        var w = dc.getWidth();
        if (match.etat == Etat.EN_JEU && p.arrets.enCours()) {
            dc.setColor(Couleurs.ORANGE, Couleurs.ORANGE);
            dc.fillRectangle(0, 0, w, y1);
            Dessin.texte(dc, w / 2, y1 - 62, Graphics.FONT_XTINY, "ARRÊT EN COURS", Graphics.COLOR_BLACK);
            Dessin.texte(dc, w / 2, y1 - 30, Graphics.FONT_MEDIUM, Format.chrono(p.arrets.enCoursDepuis(maintenant)), Graphics.COLOR_BLACK);
            return;
        }
        var gauche = ["PÉRIODE", "1re MT", Graphics.COLOR_WHITE];
        var droite;
        if (match.etat == Etat.AVANT) {
            var pret = app.enregistrement.gpsPret;
            droite = ["GPS", pret ? "OK" : "...", pret ? Couleurs.VERT : Couleurs.GRIS];
        } else if (match.etat == Etat.PAUSE) {
            gauche = ["PÉRIODE", "MT", Graphics.COLOR_WHITE];
            droite = ["REPRISE", Format.chrono(match.prochainDepart() * 60), Graphics.COLOR_WHITE];
        } else {
            gauche = ["PÉRIODE", p.libelle(), Graphics.COLOR_WHITE];
            if (p.taAnnonce != null) {
                droite = ["FIN À", Format.chrono(p.finTA()), Couleurs.ORANGE];
            } else {
                droite = ["ARRÊTS", Format.chrono(p.arrets.total(maintenant)), Couleurs.ORANGE];
            }
        }
        var ecart = w * 16 / 100;
        dessinerChamp(dc, w / 2 - ecart, y1, gauche);
        dessinerChamp(dc, w / 2 + ecart, y1, droite);
        dc.setColor(Couleurs.TRAIT, Couleurs.TRAIT);
        dc.fillRectangle(w / 2 - 1, y1 - 66, 2, 52);
    }

    // Libellé gris au-dessus, valeur en dessous. La police de la valeur
    // rétrécit si le texte dépasse la largeur du champ (pas de chevauchement).
    function dessinerChamp(dc, x, y1, champ) {
        var largeur = dc.getWidth() * 28 / 100;
        var polices = [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY];
        var police = polices[polices.size() - 1];
        for (var i = 0; i < polices.size(); i += 1) {
            if (dc.getTextWidthInPixels(champ[1], polices[i]) <= largeur) {
                police = polices[i];
                break;
            }
        }
        Dessin.texte(dc, x, y1 - 62, Graphics.FONT_XTINY, champ[0], Couleurs.GRIS);
        Dessin.texte(dc, x, y1 - 30, police, champ[1], champ[2]);
    }

    // Champ du milieu : chrono cumulé, ou chrono de pause en bleu clair.
    function dessinerChrono(dc, match, p, maintenant, y) {
        var valeur;
        var couleur = Graphics.COLOR_WHITE;
        if (match.etat == Etat.AVANT) {
            valeur = Format.chrono(0);
            couleur = Couleurs.GRIS_FONCE;
        } else if (match.etat == Etat.PAUSE) {
            valeur = Format.chrono(match.dureePause(maintenant));
            couleur = Couleurs.BLEU_PAUSE;
        } else {
            valeur = Format.chrono(p.chrono(maintenant));
        }
        Dessin.texte(dc, dc.getWidth() / 2, y, Graphics.FONT_NUMBER_THAI_HOT, valeur, couleur);
    }

    // Champ du bas : score, puis message, exclusions ou consigne.
    function dessinerBas(dc, match, maintenant, y2) {
        var w = dc.getWidth();
        Dessin.ligneScore(dc, match, y2 + 30, match.etat != Etat.AVANT);
        var y = y2 + 66;
        var message = match.messageActif(maintenant);
        if (message != null) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_XTINY, message, Couleurs.ORANGE);
        } else if (match.etat == Etat.AVANT) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_XTINY, "START : coup d'envoi", Couleurs.GRIS);
        } else {
            dessinerEnCours(dc, match, maintenant, y);
        }
    }

    // Exclusions (carré blanc + décompte) et blessures (+ rouge + chrono).
    function dessinerEnCours(dc, match, maintenant, y) {
        var items = [];
        var liste = match.exclusions.liste;
        for (var i = 0; i < liste.size(); i += 1) {
            items.add(["B", liste[i]["num"].toString() + " " + Format.court(liste[i]["restant"])]);
        }
        liste = match.blessures.liste;
        for (var j = 0; j < liste.size(); j += 1) {
            items.add(["+", liste[j]["num"].toString() + " " + Format.court(match.blessures.duree(liste[j], maintenant))]);
        }
        if (items.size() == 0) {
            return;
        }
        var police = Graphics.FONT_XTINY;
        var icone = 10;
        var g = 4;
        var espace = 14;
        var total = 0;
        for (var k = 0; k < items.size(); k += 1) {
            total += icone + g + dc.getTextWidthInPixels(items[k][1], police);
        }
        total += espace * (items.size() - 1);
        var x = (dc.getWidth() - total) / 2;
        var couleurTexte = (match.etat == Etat.PAUSE) ? Couleurs.GRIS : Graphics.COLOR_WHITE;
        for (var n = 0; n < items.size(); n += 1) {
            if (items[n][0].equals("B")) {
                dc.setColor(couleurTexte, couleurTexte);
                dc.fillRectangle(x, y - 7, 9, 13);
            } else {
                Dessin.texteGauche(dc, x, y, police, "+", Couleurs.ROUGE);
            }
            x += icone + g;
            Dessin.texteGauche(dc, x, y, police, items[n][1], couleurTexte);
            x += dc.getTextWidthInPixels(items[n][1], police) + espace;
        }
    }

    // Maquette 02.3 : proposition de temps additionnel, ajustable avec UP / DOWN.
    function dessinerTempsAdditionnel(dc, p, maintenant) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Dessin.texte(dc, w / 2, h * 20 / 100, Graphics.FONT_XTINY, "TEMPS ADDITIONNEL", Couleurs.GRIS);
        Dessin.chevron(dc, w / 2, h * 29 / 100, true);
        Dessin.texte(dc, w / 2, h / 2, Graphics.FONT_NUMBER_THAI_HOT, "+" + p.taPropose.toString(), Graphics.COLOR_WHITE);
        Dessin.chevron(dc, w / 2, h * 71 / 100, false);
        Dessin.texte(dc, w / 2, h * 80 / 100, Graphics.FONT_XTINY, "arrêts " + Format.court(p.arrets.total(maintenant)), Couleurs.GRIS);
        Dessin.coche(dc);
    }

    // Maquette 05.5 : fin du match.
    function dessinerFin(dc, match) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Dessin.texte(dc, w / 2, h * 30 / 100, Graphics.FONT_XTINY, "MATCH TERMINÉ", Couleurs.GRIS);
        Dessin.ligneScore(dc, match, h / 2, true);
        if (match.issue == null) {
            Dessin.texte(dc, w / 2, h * 68 / 100, Graphics.FONT_SMALL, "Enregistrer ?", Graphics.COLOR_WHITE);
            Dessin.coche(dc);
            Dessin.croix(dc);
        } else {
            var texte = match.issue.equals("enregistree") ? "Activité enregistrée" : "Activité supprimée";
            Dessin.texte(dc, w / 2, h * 66 / 100, Graphics.FONT_SMALL, texte, Couleurs.VERT);
            Dessin.texte(dc, w / 2, h * 77 / 100, Graphics.FONT_XTINY, "BACK : quitter", Couleurs.GRIS);
        }
    }
}
