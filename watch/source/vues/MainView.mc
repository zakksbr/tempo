import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

// Écran principal (maquette 01 et 02) : trois champs séparés par des traits.
//   haut   : période + arrêts (ou arrêt en cours, ou fin du temps additionnel)
//   milieu : chrono cumulé, qui ne s'arrête jamais
//   bas    : score, puis exclusions et blessures en cours
// Il affiche aussi la proposition de temps additionnel, la séance de tirs
// au but (maquette 08) et la fin du match. Mode assistant : maquette 09.2.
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
            dessinerFin(dc, match);
            return;
        }
        if (match.etat == Etat.TAB) {
            dessinerTAB(dc, match);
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
            dc.setColor(Couleurs.ORANGE, Couleurs.ORANGE);
            dc.fillRectangle(0, 0, w, y1);
            Dessin.texte(dc, w / 2, y1 - 62, Graphics.FONT_XTINY, "ARRÊT EN COURS", Graphics.COLOR_BLACK);
            Dessin.texte(dc, w / 2, y1 - 30, Graphics.FONT_MEDIUM, Format.chrono(p.arrets.enCoursDepuis(maintenant)), Graphics.COLOR_BLACK);
            return;
        }
        var gauche = ["PÉRIODE", "1re MT", Graphics.COLOR_WHITE];
        var droite;
        if (match.etat == Etat.AVANT) {
            var enr = app.enregistrement;
            droite = ["GPS", enr.libelleGps(), enr.couleurGps()];
        } else if (match.attenteReprise()) {
            // pause terminée : on attend le coup d'envoi de la période suivante
            gauche = ["PÉRIODE", Periode.libelleCourt(match.periodes.size()), Graphics.COLOR_WHITE];
            droite = ["PAUSE", Format.court(match.dureePause(maintenant)), Couleurs.BLEU_PAUSE];
        } else if (match.etat == Etat.PAUSE) {
            var pause = match.typePause();
            if (pause == 2) {
                gauche = ["PAUSE", "AV. PROL.", Graphics.COLOR_WHITE];
            } else if (pause == 3) {
                gauche = ["PAUSE", "ENTRE PROL.", Graphics.COLOR_WHITE];
            } else {
                gauche = ["PÉRIODE", "MT", Graphics.COLOR_WHITE];
            }
            droite = ["REPRISE", Format.chrono(match.prochainDepart() * 60), Graphics.COLOR_WHITE];
        } else {
            gauche = ["PÉRIODE", p.libelle(), Graphics.COLOR_WHITE];
            if (match.assistant()) {
                droite = ["RÔLE", "ASSIST.", Graphics.COLOR_WHITE];
            } else if (p.taAnnonce != null) {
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

    // Maquettes 05.5 et 08.4 : fin du match, avec tirs au but et sprints.
    function dessinerFin(dc, match) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        Dessin.texte(dc, w / 2, h * 30 / 100, Graphics.FONT_XTINY, "MATCH TERMINÉ", Couleurs.GRIS);
        var details = "";
        if (match.assistant()) {
            Dessin.texte(dc, w / 2, h / 2, Graphics.FONT_SMALL,
                match.journal.nombre("remplacement").toString() + " changements", Graphics.COLOR_WHITE);
        } else {
            Dessin.ligneScore(dc, match, h / 2, true);
            if (match.tab != null && match.tab.premier != null) {
                details = "t.a.b. " + match.tab.score(0).toString() + "-" + match.tab.score(1).toString() + " · ";
            }
        }
        details += match.sprints.nombre().toString() + " sprints";
        Dessin.texte(dc, w / 2, h * 59 / 100, Graphics.FONT_XTINY, details, Couleurs.GRIS);
        var message = match.messageActif(Time.now().value());
        if (match.issue == null) {
            Dessin.texte(dc, w / 2, h * 70 / 100, Graphics.FONT_SMALL, "Enregistrer ?", Graphics.COLOR_WHITE);
            Dessin.coche(dc);
            Dessin.croix(dc);
            Dessin.texte(dc, w / 2, h * 81 / 100, Graphics.FONT_XTINY,
                (message != null) ? message : "DOWN : timeline", (message != null) ? Couleurs.ORANGE : Couleurs.GRIS);
        } else {
            var texte = match.issue.equals("enregistree") ? "Activité enregistrée" : "Activité supprimée";
            Dessin.texte(dc, w / 2, h * 67 / 100, Graphics.FONT_SMALL, texte, Couleurs.VERT);
            // maquette 10.6 : envoi de la timeline au dashboard
            var envoi = "";
            var couleurEnvoi = Couleurs.GRIS;
            if (match.envoi != null && match.envoi.equals("envoye")) {
                envoi = "Timeline envoyée";
                couleurEnvoi = Couleurs.VERT;
            } else if (match.envoi != null && match.envoi.equals("attente")) {
                envoi = "Timeline en attente de synchro";
                couleurEnvoi = Couleurs.ORANGE;
            } else if (match.envoi != null) {
                envoi = "Envoi de la timeline…";
            }
            Dessin.texte(dc, w / 2, h * 76 / 100, Graphics.FONT_XTINY, envoi, couleurEnvoi);
            Dessin.texte(dc, w / 2, h * 85 / 100, Graphics.FONT_XTINY, "DOWN : timeline", Couleurs.GRIS);
        }
    }

    // Maquette 08.2 : séance de tirs au but. Une ligne de 5 ronds par équipe :
    // plein vert marqué, cercle rouge raté, cercle blanc tir en cours.
    // En mort subite, la fenêtre de 5 tirs avance avec la séance.
    function dessinerTAB(dc, match) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var tab = match.tab;
        Dessin.texte(dc, w / 2, h * 20 / 100, Graphics.FONT_XTINY, "TIRS AU BUT", Couleurs.GRIS);
        Dessin.texte(dc, w / 2, h * 35 / 100, Graphics.FONT_NUMBER_MEDIUM,
            tab.score(0).toString() + " - " + tab.score(1).toString(), Graphics.COLOR_WHITE);

        var n0 = tab.nombre(0);
        var n1 = tab.nombre(1);
        var plus = (n0 > n1) ? n0 : n1;
        var fin = plus + ((n0 == n1) ? 1 : 0);
        if (fin < Categories.TAB_SERIE) {
            fin = Categories.TAB_SERIE;
        }
        var debut = fin - Categories.TAB_SERIE;
        var auTir = (tab.vainqueur() == null) ? tab.equipeAuTir() : null;

        var police = Graphics.FONT_TINY;
        var largeurNom = dc.getTextWidthInPixels(match.equipes[0], police);
        var l1 = dc.getTextWidthInPixels(match.equipes[1], police);
        if (l1 > largeurNom) {
            largeurNom = l1;
        }
        var c = 12;
        var r = 10;
        var pas = 26;
        var total = c + 6 + largeurNom + 10 + Categories.TAB_SERIE * pas;
        var x0 = (w - total) / 2;
        for (var e = 0; e < 2; e += 1) {
            var y = (e == 0) ? h * 53 / 100 : h * 64 / 100;
            Dessin.carre(dc, x0, y - c / 2, c, match.couleurs[e]);
            Dessin.texteGauche(dc, x0 + c + 6, y, police, match.equipes[e], Graphics.COLOR_WHITE);
            var res = tab.resultats(e);
            var x = x0 + c + 6 + largeurNom + 10 + r;
            for (var i = debut; i < fin; i += 1) {
                if (i < res.size()) {
                    if (res[i]) {
                        dc.setColor(Couleurs.VERT, Couleurs.VERT);
                        dc.fillCircle(x, y, r);
                    } else {
                        dc.setColor(Couleurs.ROUGE, Graphics.COLOR_TRANSPARENT);
                        dc.setPenWidth(3);
                        dc.drawCircle(x, y, r - 1);
                    }
                } else if (i == res.size() && auTir == e) {
                    dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
                    dc.setPenWidth(3);
                    dc.drawCircle(x, y, r - 1);
                } else {
                    dc.setColor(Couleurs.TRAIT_CLAIR, Graphics.COLOR_TRANSPARENT);
                    dc.setPenWidth(2);
                    dc.drawCircle(x, y, r - 1);
                }
                dc.setPenWidth(1);
                x += pas;
            }
        }

        var bas;
        var couleur = Couleurs.GRIS;
        if (tab.premier == null) {
            bas = "START : 1er tireur";
        } else if (tab.vainqueur() != null) {
            bas = match.equipes[tab.vainqueur()] + " gagne";
            couleur = Couleurs.VERT;
        } else {
            bas = "au tir : " + match.equipes[auTir];
            couleur = Graphics.COLOR_WHITE;
        }
        Dessin.texte(dc, w / 2, h * 78 / 100, Graphics.FONT_XTINY, bas, couleur);
    }
}
