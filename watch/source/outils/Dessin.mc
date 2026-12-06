import Toybox.Graphics;
import Toybox.Lang;

// Petits éléments de dessin partagés par les vues.
module Dessin {

    // Trait de séparation entre deux champs.
    function trait(dc, y) {
        dc.setColor(Couleurs.TRAIT, Couleurs.TRAIT);
        dc.fillRectangle(0, y, dc.getWidth(), 2);
    }

    function carre(dc, x, y, taille, couleur) {
        dc.setColor(couleur, couleur);
        dc.fillRectangle(x, y, taille, taille);
    }

    // Texte centré horizontalement et verticalement sur (x, y).
    function texte(dc, x, y, police, contenu, couleur) {
        dc.setColor(couleur, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, police, contenu, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // Texte aligné à gauche, centré verticalement.
    function texteGauche(dc, x, y, police, contenu, couleur) {
        dc.setColor(couleur, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, police, contenu, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    // Position face au bouton START (2 h) et face au bouton BACK (4 h).
    function faceStart(dc) {
        return [dc.getWidth() * 84 / 100, dc.getHeight() * 29 / 100];
    }

    function faceBack(dc) {
        return [dc.getWidth() * 84 / 100, dc.getHeight() * 71 / 100];
    }

    // Coche verte : valider avec START.
    function coche(dc) {
        var p = faceStart(dc);
        dc.setColor(Couleurs.VERT, Couleurs.VERT);
        dc.fillCircle(p[0], p[1], 20);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(4);
        dc.drawLine(p[0] - 9, p[1] + 1, p[0] - 3, p[1] + 7);
        dc.drawLine(p[0] - 3, p[1] + 7, p[0] + 9, p[1] - 6);
        dc.setPenWidth(1);
    }

    // Croix rouge : refuser avec BACK.
    function croix(dc) {
        var p = faceBack(dc);
        dc.setColor(Couleurs.ROUGE, Couleurs.ROUGE);
        dc.fillCircle(p[0], p[1], 20);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(4);
        dc.drawLine(p[0] - 7, p[1] - 7, p[0] + 7, p[1] + 7);
        dc.drawLine(p[0] + 7, p[1] - 7, p[0] - 7, p[1] + 7);
        dc.setPenWidth(1);
    }

    // Chevron vers le haut (haut = true) ou vers le bas.
    function chevron(dc, x, y, haut) {
        dc.setColor(Couleurs.GRIS, Couleurs.GRIS);
        if (haut) {
            dc.fillPolygon([[x - 12, y + 6], [x, y - 6], [x + 12, y + 6]]);
        } else {
            dc.fillPolygon([[x - 12, y - 6], [x, y + 6], [x + 12, y - 6]]);
        }
    }

    // Ligne "■ CUB 1 - 0 MORON ■" centrée sur y.
    function ligneScore(dc, match, y, avecScore) {
        var w = dc.getWidth();
        // polices réduites : la ligne doit tenir dans la largeur du cercle à cette hauteur
        var policeNom = Graphics.FONT_TINY;
        var policeScore = Graphics.FONT_SMALL;
        var n0 = match.equipes[0];
        var n1 = match.equipes[1];
        var s = avecScore ? match.score(0).toString() + " - " + match.score(1).toString() : "-";
        var c = 12;
        var g = 6;
        var w0 = dc.getTextWidthInPixels(n0, policeNom);
        var w1 = dc.getTextWidthInPixels(n1, policeNom);
        var ws = dc.getTextWidthInPixels(s, policeScore);
        var x = (w - (c + g + w0 + g + ws + g + w1 + g + c)) / 2;
        carre(dc, x, y - c / 2, c, match.couleurs[0]);
        x += c + g;
        texteGauche(dc, x, y, policeNom, n0, Graphics.COLOR_WHITE);
        x += w0 + g;
        texteGauche(dc, x, y, policeScore, s, Graphics.COLOR_WHITE);
        x += ws + g;
        texteGauche(dc, x, y, policeNom, n1, Graphics.COLOR_WHITE);
        x += w1 + g;
        carre(dc, x, y - c / 2, c, match.couleurs[1]);
    }
}
