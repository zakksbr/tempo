import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

// Écran principal (maquette 01 et 02) : trois champs séparés par des traits.
//   haut   : période + arrêts (ou arrêt en cours, ou fin du temps additionnel)
//   milieu : chrono cumulé, qui ne s'arrête jamais
//   bas    : score, puis exclusions et blessures en cours
// Il affiche aussi la proposition de temps additionnel. Tirs au but et fin du
// match : EcranTirsAuBut et EcranFin. Mode assistant : maquette 09.2.
class MainView extends WatchUi.View {

    function initialize() {
        View.initialize();
    }

    // Écran quitté (menu, saisie, musique) : plus d'action BACK en attente.
    function onHide() {
        Retour.annuler();
    }

    function onUpdate(dc) {
        var app = getApp();
        var match = app.match;
        var maintenant = Time.now().value();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();

        if (match.etat == Etat.TERMINE) {
            EcranFin.dessiner(dc, match);
            return;
        }
        if (match.etat == Etat.TAB) {
            EcranTirsAuBut.dessiner(dc, match);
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
        dessinerGps(dc, app, match);
    }

    // Avant le coup d'envoi : anneau autour de l'écran, comme les activités
    // Garmin (un quart par étape, vert plein quand le signal est bon).
    // Pendant le jeu : « GPS » en haut de l'écran tant que le signal n'est
    // pas au moins moyen. Rien pendant les pauses (vestiaires).
    function dessinerGps(dc, app, match) {
        var enr = app.enregistrement;
        var n = enr.niveauGps();
        var w = dc.getWidth();
        var cx = w / 2;
        var cy = dc.getHeight() / 2;
        if (match.etat == Etat.AVANT) {
            var r = cx - 4;
            dc.setPenWidth(6);
            dc.setColor(Couleurs.TRAIT, Graphics.COLOR_TRANSPARENT);
            dc.drawCircle(cx, cy, r);
            dc.setColor(enr.couleurGps(), Graphics.COLOR_TRANSPARENT);
            if (n >= 4) {
                dc.drawCircle(cx, cy, r);
            } else {
                dc.drawArc(cx, cy, r, Graphics.ARC_CLOCKWISE, 90, (450 - 90 * n) % 360);
            }
            dc.setPenWidth(1);
        } else if (match.etat == Etat.EN_JEU && n < 3) {
            Dessin.texte(dc, cx, dc.getHeight() * 9 / 100, Graphics.FONT_XTINY, "GPS " + enr.libelleGps(), enr.couleurGps());
        }
    }

    // Champ du haut : deux petits champs, ou bandeau orange pendant un arrêt.
    function dessinerHaut(dc, app, match, p, maintenant, y1) {
        var w = dc.getWidth();
        if (match.etat == Etat.EN_JEU && p.arrets.enCours()) {
            dessinerArret(dc, p, maintenant, y1);
            return;
        }
        var ecart = w * 16 / 100;
        dessinerChamp(dc, w / 2 - ecart, y1, champPeriode(match, p));
        dessinerChamp(dc, w / 2 + ecart, y1, champDroit(app, match, p, maintenant));
        dc.setColor(Couleurs.TRAIT, Couleurs.TRAIT);
        dc.fillRectangle(w / 2 - 1, y1 - 66, 2, 52);
    }

    function dessinerArret(dc, p, maintenant, y1) {
        var w = dc.getWidth();
        dc.setColor(Couleurs.ORANGE, Couleurs.ORANGE);
        dc.fillRectangle(0, 0, w, y1);
        Dessin.texte(dc, w / 2, y1 - 62, Graphics.FONT_XTINY, "ARRÊT EN COURS", Graphics.COLOR_BLACK);
        Dessin.texte(dc, w / 2, y1 - 30, Graphics.FONT_MEDIUM, Format.chrono(p.arrets.enCoursDepuis(maintenant)), Graphics.COLOR_BLACK);
    }

    // Champ de gauche : [libellé, valeur, couleur].
    function champPeriode(match, p) {
        if (match.etat == Etat.EN_JEU) {
            return ["PÉRIODE", p.libelle(), Graphics.COLOR_WHITE];
        }
        if (match.etat == Etat.AVANT || match.attenteReprise()) {
            // période qui va commencer
            return ["PÉRIODE", Periode.libelleCourt(match.periodes.size()), Graphics.COLOR_WHITE];
        }
        if (match.typePause() == 2) {
            return ["PAUSE", "AV. PROL.", Graphics.COLOR_WHITE];
        }
        if (match.typePause() == 3) {
            return ["PAUSE", "ENTRE PROL.", Graphics.COLOR_WHITE];
        }
        return ["PÉRIODE", "MT", Graphics.COLOR_WHITE];
    }

    // Champ de droite : [libellé, valeur, couleur].
    function champDroit(app, match, p, maintenant) {
        if (match.etat == Etat.AVANT) {
            var enr = app.enregistrement;
            return ["GPS", enr.libelleGps(), enr.couleurGps()];
        }
        if (match.attenteReprise()) {
            return ["PAUSE", Format.court(match.dureePause(maintenant)), Couleurs.BLEU_PAUSE];
        }
        if (match.etat == Etat.PAUSE) {
            return ["REPRISE", Format.chrono(match.prochainDepart() * 60), Graphics.COLOR_WHITE];
        }
        if (match.assistant()) {
            return ["RÔLE", "ASSIST.", Graphics.COLOR_WHITE];
        }
        if (p.taAnnonce != null) {
            return ["FIN À", Format.chrono(p.finTA()), Couleurs.ORANGE];
        }
        return ["ARRÊTS", Format.chrono(p.arrets.total(maintenant)), Couleurs.ORANGE];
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
        } else if (match.attenteReprise()) {
            valeur = Format.chrono(match.prochainDepart() * 60);
            couleur = Couleurs.GRIS_FONCE;
        } else if (match.etat == Etat.PAUSE && !match.pauseLancee()) {
            valeur = Format.chrono(0);
            couleur = Couleurs.GRIS_FONCE;
        } else if (match.etat == Etat.PAUSE) {
            valeur = Format.chrono(match.dureePause(maintenant));
            couleur = pauseDepassee(match, maintenant) ? Couleurs.ORANGE : Couleurs.BLEU_PAUSE;
        } else {
            valeur = Format.chrono(p.chrono(maintenant));
        }
        Dessin.texte(dc, dc.getWidth() / 2, y, Graphics.FONT_NUMBER_THAI_HOT, valeur, couleur);
    }

    // Pause entre les prolongations au-delà de 15 min (maquette 07.4).
    function pauseDepassee(match, maintenant) {
        return match.etat == Etat.PAUSE && match.typePause() == 3
            && match.dureePause(maintenant) >= Categories.DUREE_MI_TEMPS * 60;
    }

    // Champ du bas : score, puis message, exclusions ou consigne.
    function dessinerBas(dc, match, maintenant, y2) {
        var w = dc.getWidth();
        if (match.assistant()) {
            dessinerBasAssistant(dc, match, y2);
            return;
        }
        Dessin.ligneScore(dc, match, y2 + 30, match.etat != Etat.AVANT);
        var y = y2 + 66;
        var message = match.messageActif(maintenant);
        if (message != null) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_XTINY, message, Couleurs.ORANGE);
        } else if (match.attenteReprise()) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_XTINY, "START : coup d'envoi", Couleurs.GRIS);
        } else if (match.etat == Etat.PAUSE && !match.pauseLancee()) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_XTINY,
                (match.typePause() == 1) ? "START : chrono mi-temps" : "START : chrono pause", Couleurs.GRIS);
        } else if (pauseDepassee(match, maintenant)) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_XTINY, "15 min dépassées", Couleurs.ORANGE);
        } else if (match.etat == Etat.PAUSE && match.exclusions.liste.size() == 0 && match.blessures.liste.size() == 0) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_XTINY, "UP : changement", Couleurs.GRIS);
        } else if (match.etat == Etat.AVANT) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_XTINY, "START : coup d'envoi", Couleurs.GRIS);
        } else {
            dessinerEnCours(dc, match, maintenant, y);
        }
    }

    // Mode assistant : dernier changement au lieu du score.
    function dessinerBasAssistant(dc, match, y2) {
        var w = dc.getWidth();
        if (match.etat == Etat.AVANT) {
            var message = match.messageActif(Time.now().value());
            Dessin.texte(dc, w / 2, y2 + 40, Graphics.FONT_XTINY, (message != null) ? message : "START : coup d'envoi",
                (message != null) ? Couleurs.ORANGE : Couleurs.GRIS);
            return;
        }
        if (match.attenteReprise()) {
            Dessin.texte(dc, w / 2, y2 + 40, Graphics.FONT_XTINY, "START : coup d'envoi", Couleurs.GRIS);
            return;
        }
        if (match.etat == Etat.PAUSE && !match.pauseLancee()) {
            Dessin.texte(dc, w / 2, y2 + 40, Graphics.FONT_XTINY, "START : chrono pause", Couleurs.GRIS);
            return;
        }
        var e = match.dernierRemplacement();
        if (e == null) {
            Dessin.texte(dc, w / 2, y2 + 40, Graphics.FONT_XTINY, "UP : remplacement", Couleurs.GRIS);
            return;
        }
        Dessin.texte(dc, w / 2, y2 + 24, Graphics.FONT_XTINY, "DERNIER CHANGEMENT", Couleurs.GRIS);
        var minute = e["min"] + "'";
        var texte = e["num"].toString() + " > " + e["entrant"].toString();
        var police = Graphics.FONT_SMALL;
        var wm = dc.getTextWidthInPixels(minute, police);
        var wt = dc.getTextWidthInPixels(texte, police);
        var c = 12;
        var g = 8;
        var x = (w - (wm + g + c + g + wt)) / 2;
        var y = y2 + 56;
        Dessin.texteGauche(dc, x, y, police, minute, Couleurs.GRIS);
        x += wm + g;
        Dessin.carre(dc, x, y - c / 2, c, match.couleurs[e["eq"]]);
        x += c + g;
        Dessin.texteGauche(dc, x, y, police, texte, Graphics.COLOR_WHITE);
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
}
