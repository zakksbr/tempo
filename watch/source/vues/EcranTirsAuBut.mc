import Toybox.Graphics;
import Toybox.Lang;

// Séance de tirs au but (maquette 08.2) : score, une ligne de 5 ronds par
// équipe (plein vert marqué, croix rouge raté, cercle blanc tir en cours),
// équipe au tir. En mort subite, la fenêtre de 5 tirs avance avec la séance.
module EcranTirsAuBut {

    const RAYON = 13;
    const PAS = 34;      // d'un rond au suivant

    function dessiner(dc, match) {
        var tab = match.tab;
        Dessin.ligneLarge(dc, 48, 32, "Tirs au but", Couleurs.GRIS);
        Dessin.ligneLarge(dc, 120, 110, tab.score(0).toString() + " - " + tab.score(1).toString(), Graphics.COLOR_WHITE);
        dessinerEquipe(dc, match, 0, 210);
        dessinerEquipe(dc, match, 1, 262);
        dessinerConsigne(dc, match);
    }

    // Premier des 5 tirs affichés : 0, puis la fenêtre avance en mort subite.
    function premierTirAffiche(tab) {
        var n0 = tab.nombre(0);
        var n1 = tab.nombre(1);
        var fin = ((n0 > n1) ? n0 : n1) + ((n0 == n1) ? 1 : 0);
        return (fin < Categories.TAB_SERIE) ? 0 : fin - Categories.TAB_SERIE;
    }

    // Nom dans la couleur de l'équipe, aligné à gauche des 5 ronds.
    function dessinerEquipe(dc, match, equipe, y) {
        var tab = match.tab;
        var nom = match.equipes[equipe];
        Dessin.texteGauche(dc, 48, y, Polices.ajustee(dc, nom, 36, 100), nom, match.couleurs[equipe]);
        var x = 184;
        var resultats = tab.resultats(equipe);
        var auTir = tab.vainqueur() == null && tab.equipeAuTir() == equipe;
        var debut = premierTirAffiche(tab);
        for (var i = debut; i < debut + Categories.TAB_SERIE; i += 1) {
            if (i < resultats.size()) {
                dessinerTir(dc, x, y, resultats[i]);
            } else if (i == resultats.size() && auTir) {
                dessinerCercle(dc, x, y, Graphics.COLOR_WHITE, 5);
            } else {
                dessinerCercle(dc, x, y, Couleurs.VIDE, 2);
            }
            x += PAS;
        }
    }

    // Marqué : rond vert plein. Raté : croix rouge.
    function dessinerTir(dc, x, y, marque) {
        if (marque) {
            dc.setColor(Couleurs.VERT, Couleurs.VERT);
            dc.fillCircle(x, y, RAYON);
            return;
        }
        dc.setColor(Couleurs.ROUGE, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(6);
        dc.drawLine(x - 9, y - 9, x + 9, y + 9);
        dc.drawLine(x + 9, y - 9, x - 9, y + 9);
        dc.setPenWidth(1);
    }

    function dessinerCercle(dc, x, y, couleur, epaisseur) {
        dc.setColor(couleur, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(epaisseur);
        dc.drawCircle(x, y, RAYON - 1);
        dc.setPenWidth(1);
    }

    // Boutons rappelés jusqu'au premier tir, puis équipe au tir ou gagnante.
    function dessinerConsigne(dc, match) {
        var tab = match.tab;
        if (tab.premier == null) {
            Dessin.ligneLarge(dc, 322, 32, "START : 1er tireur", Graphics.COLOR_WHITE);
        } else if (tab.vainqueur() != null) {
            Dessin.ligneLarge(dc, 322, 36, match.equipes[tab.vainqueur()] + " gagne", Couleurs.VERT);
        } else {
            var equipe = tab.equipeAuTir();
            Dessin.ligneLarge(dc, 312, 34, "au tir : " + match.equipes[equipe], match.couleurs[equipe]);
            if (tab.tirs.size() == 0) {
                Dessin.ligneLarge(dc, 345, 26, "UP but, DOWN raté", Couleurs.GRIS);
            }
        }
    }
}
