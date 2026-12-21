import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;

// Éléments de dessin partagés par les vues. Écran rond : tout ce qui dépend de
// la largeur disponible passe par largeurA, qui tient compte du bord et de l'anneau.
module Dessin {

    const ANNEAU = 12;         // épaisseur de l'anneau autour de l'écran
    const ANNEAU_ARRET = 18;   // plus épais pendant un arrêt de jeu
    const A_COTE_ANNEAU = 18;
    const SANS_ANNEAU = 7;

    // Écran noir, contours lissés.
    function fond(dc) {
        dc.setAntiAlias(true);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
    }

    // Largeur utilisable pour une ligne de texte centrée en y, de demi-hauteur demi.
    // bord : distance à garder avec le bord de l'écran (A_COTE_ANNEAU ou SANS_ANNEAU).
    function largeurA(dc, y, demi, bord) {
        var r = dc.getWidth() / 2 - bord;
        var ecart = y - dc.getHeight() / 2;
        ecart = ((ecart < 0) ? -ecart : ecart) + demi;
        return (ecart >= r) ? 0 : (2 * Math.sqrt(r * r - ecart * ecart)).toNumber();
    }

    // Texte centré en gras, réduit s'il dépasse l'anneau à cette hauteur.
    function ligne(dc, y, taille, contenu, couleur) {
        ligneBord(dc, y, taille, contenu, couleur, A_COTE_ANNEAU);
    }

    // Même chose sur un écran sans anneau : plus de place.
    function ligneLarge(dc, y, taille, contenu, couleur) {
        ligneBord(dc, y, taille, contenu, couleur, SANS_ANNEAU);
    }

    function ligneBord(dc, y, taille, contenu, couleur, bord) {
        var largeur = largeurA(dc, y, taille * 36 / 100, bord);
        texte(dc, dc.getWidth() / 2, y, Polices.ajustee(dc, contenu, taille, largeur), contenu, couleur);
    }

    // Plusieurs lignes séparées par un retour, bloc centré sur y.
    function lignes(dc, y, taille, contenu, couleur, bord) {
        var pas = taille * 125 / 100;
        var parties = decouper(contenu);
        var haut = y - pas * (parties.size() - 1) / 2;
        for (var i = 0; i < parties.size(); i += 1) {
            ligneBord(dc, haut + i * pas, taille, parties[i], couleur, bord);
        }
    }

    function decouper(contenu) {
        var parties = [];
        var reste = contenu;
        var fin = reste.find("\n");
        while (fin != null) {
            parties.add(reste.substring(0, fin));
            reste = reste.substring(fin + 1, reste.length());
            fin = reste.find("\n");
        }
        parties.add(reste);
        return parties;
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

    // Anneau autour de l'écran, rempli depuis midi. part : de 0.0 à 1.0.
    function anneau(dc, part, couleur, epaisseur) {
        var c = dc.getWidth() / 2;
        var r = c - epaisseur / 2;
        var degres = (part * 360).toNumber();
        dc.setPenWidth(epaisseur);
        dc.setColor((degres >= 360) ? couleur : Couleurs.PISTE, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(c, c, r);
        if (degres > 0 && degres < 360) {
            dc.setColor(couleur, Graphics.COLOR_TRANSPARENT);
            dc.drawArc(c, c, r, Graphics.ARC_CLOCKWISE, 90, (450 - degres) % 360);
        }
        dc.setPenWidth(1);
    }

    // Coche verte : valider avec START.
    function coche(dc, y) {
        var x = dc.getWidth() * 84 / 100;
        pastille(dc, x, y, Couleurs.VERT);
        dc.drawLine(x - 10, y + 1, x - 3, y + 8);
        dc.drawLine(x - 3, y + 8, x + 10, y - 7);
        dc.setPenWidth(1);
    }

    // Croix rouge : refuser avec BACK.
    function croix(dc, y) {
        var x = dc.getWidth() * 84 / 100;
        pastille(dc, x, y, Couleurs.ROUGE);
        dc.drawLine(x - 8, y - 8, x + 8, y + 8);
        dc.drawLine(x + 8, y - 8, x - 8, y + 8);
        dc.setPenWidth(1);
    }

    function pastille(dc, x, y, couleur) {
        dc.setColor(couleur, couleur);
        dc.fillCircle(x, y, 22);
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(5);
    }

    // Chevron vers le haut (haut = true) ou vers le bas.
    function chevron(dc, x, y, haut) {
        dc.setColor(Couleurs.GRIS, Couleurs.GRIS);
        var s = haut ? 1 : -1;
        dc.fillPolygon([[x - 16, y + 8 * s], [x, y - 8 * s], [x + 16, y + 8 * s]]);
    }

    // Petit carton, centré sur (x, y).
    function carton(dc, x, y, couleur) {
        dc.setColor(couleur, couleur);
        dc.fillRoundedRectangle(x - 8, y - 11, 16, 22, 2);
    }

    // Croix de blessure, centrée sur (x, y).
    function blessure(dc, x, y) {
        dc.setColor(Couleurs.ROUGE, Couleurs.ROUGE);
        dc.fillRectangle(x - 3, y - 10, 6, 20);
        dc.fillRectangle(x - 10, y - 3, 20, 6);
    }

    // Largeur du plus long des deux noms à cette taille.
    function plusLong(dc, noms, taille) {
        var l0 = dc.getTextWidthInPixels(noms[0], Polices.gras(taille));
        var l1 = dc.getTextWidthInPixels(noms[1], Polices.gras(taille));
        return (l1 > l0) ? l1 : l0;
    }

    // Les équipes de part et d'autre du score (ou d'un tiret), nom dans sa couleur.
    function affiche(dc, match, y, milieu) {
        var c = dc.getWidth() / 2;
        var place = largeurA(dc, y, 14, A_COTE_ANNEAU) / 2 - 10;
        // noms longs : score un peu plus petit, pour que les noms restent lisibles
        var police = Polices.gras(78);
        if (plusLong(dc, match.equipes, 30) > place - dc.getTextWidthInPixels(milieu, police) / 2) {
            police = Polices.gras(62);
        }
        texte(dc, c, y, police, milieu, Graphics.COLOR_WHITE);
        var demiScore = dc.getTextWidthInPixels(milieu, police) / 2;
        place -= demiScore;
        for (var e = 0; e < 2; e += 1) {
            var ecart = demiScore + 10 + place / 2;
            texte(dc, (e == 0) ? c - ecart : c + ecart, y + 3,
                Polices.ajustee(dc, match.equipes[e], 34, place), match.equipes[e], match.couleurs[e]);
        }
    }
}
