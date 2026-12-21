import Toybox.Graphics;
import Toybox.Lang;

// Séance de tirs au but (maquette 08.2) : score, une ligne de 5 ronds par
// équipe (plein vert marqué, cercle rouge raté, cercle blanc tir en cours),
// équipe au tir. En mort subite, la fenêtre de 5 tirs avance avec la séance.
module EcranTirsAuBut {

    const RAYON = 10;
    const PAS = 26;      // d'un rond au suivant
    const CARRE = 12;    // carré de couleur de l'équipe

    function dessiner(dc, match) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var tab = match.tab;
        Dessin.texte(dc, w / 2, h * 20 / 100, Graphics.FONT_XTINY, "TIRS AU BUT", Couleurs.GRIS);
        Dessin.texte(dc, w / 2, h * 35 / 100, Graphics.FONT_NUMBER_MEDIUM,
            tab.score(0).toString() + " - " + tab.score(1).toString(), Graphics.COLOR_WHITE);
        var largeurNom = largeurDesNoms(dc, match.equipes);
        dessinerEquipe(dc, match, 0, h * 53 / 100, largeurNom);
        dessinerEquipe(dc, match, 1, h * 64 / 100, largeurNom);
        dessinerConsigne(dc, match);
    }

    function largeurDesNoms(dc, equipes) {
        var l0 = dc.getTextWidthInPixels(equipes[0], Graphics.FONT_TINY);
        var l1 = dc.getTextWidthInPixels(equipes[1], Graphics.FONT_TINY);
        return (l1 > l0) ? l1 : l0;
    }

    // Premier des 5 tirs affichés : 0, puis la fenêtre avance en mort subite.
    function premierTirAffiche(tab) {
        var n0 = tab.nombre(0);
        var n1 = tab.nombre(1);
        var fin = ((n0 > n1) ? n0 : n1) + ((n0 == n1) ? 1 : 0);
        return (fin < Categories.TAB_SERIE) ? 0 : fin - Categories.TAB_SERIE;
    }

    function dessinerEquipe(dc, match, equipe, y, largeurNom) {
        var tab = match.tab;
        var total = CARRE + 6 + largeurNom + 10 + Categories.TAB_SERIE * PAS;
        var x = (dc.getWidth() - total) / 2;
        Dessin.carre(dc, x, y - CARRE / 2, CARRE, match.couleurs[equipe]);
        x += CARRE + 6;
        Dessin.texteGauche(dc, x, y, Graphics.FONT_TINY, match.equipes[equipe], Graphics.COLOR_WHITE);
        x += largeurNom + 10 + RAYON;
        var resultats = tab.resultats(equipe);
        var auTir = tab.vainqueur() == null && tab.equipeAuTir() == equipe;
        var debut = premierTirAffiche(tab);
        for (var i = debut; i < debut + Categories.TAB_SERIE; i += 1) {
            if (i < resultats.size()) {
                dessinerTir(dc, x, y, resultats[i]);
            } else if (i == resultats.size() && auTir) {
                dessinerCercle(dc, x, y, Graphics.COLOR_WHITE, 3);
            } else {
                dessinerCercle(dc, x, y, Couleurs.TRAIT_CLAIR, 2);
            }
            x += PAS;
        }
    }

    function dessinerTir(dc, x, y, marque) {
        if (marque) {
            dc.setColor(Couleurs.VERT, Couleurs.VERT);
            dc.fillCircle(x, y, RAYON);
        } else {
            dessinerCercle(dc, x, y, Couleurs.ROUGE, 3);
        }
    }

    function dessinerCercle(dc, x, y, couleur, epaisseur) {
        dc.setColor(couleur, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(epaisseur);
        dc.drawCircle(x, y, RAYON - 1);
        dc.setPenWidth(1);
    }

    function dessinerConsigne(dc, match) {
        var tab = match.tab;
        var texte;
        var couleur;
        if (tab.premier == null) {
            texte = "START : 1er tireur";
            couleur = Couleurs.GRIS;
        } else if (tab.vainqueur() != null) {
            texte = match.equipes[tab.vainqueur()] + " gagne";
            couleur = Couleurs.VERT;
        } else {
            texte = "au tir : " + match.equipes[tab.equipeAuTir()];
            couleur = Graphics.COLOR_WHITE;
        }
        Dessin.texte(dc, dc.getWidth() / 2, dc.getHeight() * 78 / 100, Graphics.FONT_XTINY, texte, couleur);
    }
}
