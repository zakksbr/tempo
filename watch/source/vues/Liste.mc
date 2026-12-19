import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Liste aux boutons, dessinée par l'appli (maquettes 03, 04, 06) :
// élément choisi en gros entre deux traits, voisins en gris, barre de
// défilement sur le bord droit. UP / DOWN défilent (UP maintenu : défilement
// rapide ; DOWN maintenu est pris par la montre pour la musique), START valide.
// Dans les saisies, BACK doit être MAINTENU 1,5 s pour revenir en arrière :
// un appui court affiche seulement un rappel.
//
// options : tableau de [identifiant, libellé, sous-libellé ou null, couleur ou null].
class ListeView extends WatchUi.View {

    var titre;
    var logo;          // image affichée à la place du titre (accueil), ou null
    var options;
    var index;
    var numeros;       // grands chiffres (liste des numéros)
    var rappelDebut;   // début du rappel « maintenir BACK » (System.getTimer), ou null
    var minuteur;
    var sens;

    function initialize(texteTitre, listeOptions, depart, grandsChiffres) {
        View.initialize();
        titre = texteTitre;
        logo = null;
        options = listeOptions;
        index = depart;
        numeros = grandsChiffres;
        rappelDebut = null;
        minuteur = null;
        sens = 0;
    }

    function onHide() {
        arreterDefilement();
        Retour.annuler();
    }

    function deplacer(pas) {
        index = Liste.suivant(index, options.size(), pas);
        WatchUi.requestUpdate();
    }

    // UP / DOWN maintenus : défilement rapide après 0,45 s.
    function demarrerDefilement(pas) {
        arreterDefilement();
        sens = pas;
        minuteur = new Timer.Timer();
        minuteur.start(method(:premierPas), 450, false);
    }

    function premierPas() {
        deplacer(sens);
        if (minuteur != null) {
            minuteur.start(method(:pasRapide), 110, true);
        }
    }

    function pasRapide() {
        deplacer(sens);
    }

    function arreterDefilement() {
        if (minuteur != null) {
            minuteur.stop();
            minuteur = null;
        }
    }

    function afficherRappel() {
        rappelDebut = System.getTimer();
        Alertes.courte();
        WatchUi.requestUpdate();
    }

    function onUpdate(dc) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        if (logo != null) {
            dc.drawBitmap(w / 2 - logo.getWidth() / 2, h * 15 / 100 - logo.getHeight() / 2, logo);
        } else {
            Dessin.texte(dc, w / 2, h * 15 / 100, Graphics.FONT_XTINY, titre, Couleurs.GRIS);
        }

        var n = options.size();
        var bande = h * 23 / 100;
        var haut = h / 2 - bande / 2;
        var ecart = h * 19 / 100;
        if (n == 2) {
            // deux choix : l'autre une seule fois, à sa place dans la liste
            if (index == 0) {
                dessinerVoisin(dc, options[1], h / 2 + ecart + bande / 4);
            } else {
                dessinerVoisin(dc, options[0], h / 2 - ecart - bande / 4);
            }
        } else if (n > 2) {
            dessinerVoisin(dc, options[Liste.suivant(index, n, -1)], h / 2 - ecart - bande / 4);
            dessinerVoisin(dc, options[Liste.suivant(index, n, 1)], h / 2 + ecart + bande / 4);
        }
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_WHITE);
        dc.fillRectangle(0, haut, w, 2);
        dc.fillRectangle(0, haut + bande, w, 2);
        dessinerChoisi(dc, options[index], h / 2, bande);
        dessinerBarre(dc, n);

        if (Boutons.ecart(rappelDebut, System.getTimer()) < 2000) {
            Dessin.texte(dc, w / 2, h * 87 / 100, Graphics.FONT_XTINY, "Maintenir BACK : retour", Couleurs.ORANGE);
        }
    }

    function dessinerChoisi(dc, o, y, bande) {
        var w = dc.getWidth();
        var largeur = w * 78 / 100;
        if (numeros) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_NUMBER_HOT, o[1], Graphics.COLOR_WHITE);
            return;
        }
        var yTexte = (o[2] != null) ? y - bande / 6 : y;
        var police = Liste.police(dc, o[1], largeur - ((o[3] != null) ? 30 : 0),
            [Graphics.FONT_MEDIUM, Graphics.FONT_SMALL, Graphics.FONT_TINY]);
        var texte = o[1];
        if (police == null) {
            // libellé trop long (motifs) : sur deux lignes dans la bande
            police = Graphics.FONT_XTINY;
            texte = Graphics.fitTextToArea(o[1], police, largeur, bande - 8, true);
            if (texte == null) {
                texte = o[1];
            }
            yTexte = y;
        }
        Liste.libelle(dc, w / 2, yTexte, police, texte, o[3], Graphics.COLOR_WHITE, 16);
        if (o[2] != null && police != Graphics.FONT_XTINY) {
            Dessin.texte(dc, w / 2, y + bande / 4, Graphics.FONT_XTINY, o[2], Couleurs.GRIS);
        }
    }

    function dessinerVoisin(dc, o, y) {
        var w = dc.getWidth();
        if (numeros) {
            Dessin.texte(dc, w / 2, y, Graphics.FONT_NUMBER_MILD, o[1], Couleurs.GRIS_FONCE);
            return;
        }
        var police = Liste.police(dc, o[1], w * 64 / 100, [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY]);
        var texte = o[1];
        if (police == null) {
            police = Graphics.FONT_XTINY;
            texte = Graphics.fitTextToArea(o[1], police, w * 64 / 100, 30, true);
            if (texte == null) {
                texte = o[1];
            }
        }
        Liste.libelle(dc, w / 2, y, police, texte, o[3], Couleurs.GRIS, 12);
    }

    // Barre de défilement sur le bord droit (arc entre 2 h et 4 h).
    function dessinerBarre(dc, n) {
        if (n <= 1) {
            return;
        }
        var cx = dc.getWidth() / 2;
        var cy = dc.getHeight() / 2;
        var r = cx - 6;
        dc.setPenWidth(5);
        dc.setColor(Couleurs.TRAIT, Graphics.COLOR_TRANSPARENT);
        dc.drawArc(cx, cy, r, Graphics.ARC_CLOCKWISE, 45, 315);
        var debut = 45 - 90 * index / n;
        var fin = 45 - 90 * (index + 1) / n;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawArc(cx, cy, r, Graphics.ARC_CLOCKWISE, (debut + 360) % 360, (fin + 360) % 360);
        dc.setPenWidth(1);
    }
}

class ListeDelegate extends WatchUi.BehaviorDelegate {

    var vue;
    var rappel;
    var maintien;   // BACK doit être maintenu pour revenir

    function initialize(v, methode, backMaintenu) {
        BehaviorDelegate.initialize();
        vue = v;
        rappel = methode;
        maintien = backMaintenu;
    }

    function valider() {
        vue.arreterDefilement();
        rappel.invoke(vue.options[vue.index][0]);
    }

    function retour() {
        vue.arreterDefilement();
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    function onKeyPressed(evenement) {
        var touche = evenement.getKey();
        if (touche == WatchUi.KEY_ESC) {
            Retour.presse(maintien ? method(:retour) : null);
        } else if (touche == WatchUi.KEY_UP) {
            vue.demarrerDefilement(-1);
        }
        return false;
    }

    function onKeyReleased(evenement) {
        var touche = evenement.getKey();
        if (touche == WatchUi.KEY_ESC) {
            if (Retour.relache()) {
                // déjà revenu en arrière au bout de 1,5 s
            } else if (!maintien) {
                retour();
            } else {
                vue.afficherRappel();
            }
            return true;
        }
        if (touche == WatchUi.KEY_UP) {
            vue.arreterDefilement();
        }
        return false;
    }

    function onKey(evenement) {
        if (Boutons.estStart(evenement)) {
            valider();
            return true;
        }
        if (Retour.estBack(evenement)) {
            // décidé au relâchement ; sans appuis séparés, comportement normal
            if (!Retour.mesurable()) {
                retour();
            }
            return true;
        }
        return false;
    }

    function onBack() {
        if (!Retour.mesurable()) {
            retour();
        }
        return true;
    }

    function onSelect() {
        if (!Boutons.toucherRecent()) {
            valider();
        }
        return true;
    }

    function onPreviousPage() {
        vue.deplacer(-1);
        return true;
    }

    function onNextPage() {
        vue.deplacer(1);
        return true;
    }

    function onTap(evenement) {
        Boutons.noterToucher();
        return true;
    }

    function onSwipe(evenement) {
        Boutons.noterToucher();
        return true;
    }

    function onHold(evenement) {
        Boutons.noterToucher();
        return true;
    }

    function onRelease(evenement) {
        Boutons.noterToucher();
        return true;
    }
}

module Liste {

    // Index suivant, en boucle.
    function suivant(index, n, pas) {
        if (n == 0) {
            return 0;
        }
        return ((index + pas) % n + n) % n;
    }

    // Plus grande police où le texte tient dans la largeur, ou null.
    function police(dc, texte, largeur, polices) {
        for (var i = 0; i < polices.size(); i += 1) {
            if (dc.getTextWidthInPixels(texte, polices[i]) <= largeur) {
                return polices[i];
            }
        }
        return null;
    }

    // Libellé centré, précédé d'un carré de couleur s'il y en a un.
    function libelle(dc, x, y, police, texte, couleurCarre, couleurTexte, cote) {
        if (couleurCarre == null) {
            Dessin.texte(dc, x, y, police, texte, couleurTexte);
            return;
        }
        var lt = dc.getTextWidthInPixels(texte, police);
        var g = 10;
        var x0 = x - (cote + g + lt) / 2;
        Dessin.carre(dc, x0, y - cote / 2, cote, couleurCarre);
        Dessin.texteGauche(dc, x0 + cote + g, y, police, texte, couleurTexte);
    }

    // remplacer = true : remplace la vue courante, sinon s'empile dessus.
    function afficher(titre, options, depart, rappel, remplacer, maintien, numeros) {
        var vue = new ListeView(titre, options, depart, numeros);
        var delegue = new ListeDelegate(vue, rappel, maintien);
        if (remplacer) {
            WatchUi.switchToView(vue, delegue, WatchUi.SLIDE_IMMEDIATE);
        } else {
            WatchUi.pushView(vue, delegue, WatchUi.SLIDE_IMMEDIATE);
        }
    }
}
