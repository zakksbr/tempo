import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Liste aux boutons, dessinée par l'appli (maquettes 03, 04, 06) :
// élément choisi en très gros, voisins en plus petit, position dans la liste
// sur le bord droit. UP / DOWN défilent (UP maintenu : défilement
// rapide ; DOWN maintenu est pris par la montre pour la musique), START valide.
// Dans les saisies, un seul appui sur BACK ne fait rien perdre (rappel affiché) :
// BACK maintenu 1,5 s ou deux appuis en moins de 3 s pour revenir en arrière.
//
// options : tableau de [identifiant, libellé, sous-libellé ou null, couleur ou null].
class ListeView extends WatchUi.View {

    var titre;
    var couleurTitre;  // couleur de l'équipe concernée, ou null
    var logo;          // image affichée à la place du titre (accueil), ou null
    var options;
    var index;
    var numeros;       // grands chiffres (liste des numéros)
    var rappelDebut;   // début du rappel « encore BACK » (System.getTimer), ou null
    var minuteur;
    var sens;
    var debutDefilement;

    function initialize(texteTitre, listeOptions, depart, grandsChiffres) {
        View.initialize();
        titre = texteTitre;
        couleurTitre = null;
        logo = null;
        options = listeOptions;
        index = depart;
        numeros = grandsChiffres;
        rappelDebut = null;
        minuteur = null;
        sens = 0;
        debutDefilement = null;
    }

    function onHide() {
        arreterDefilement();
        Retour.annuler();
    }

    function deplacer(pas) {
        index = Liste.suivant(index, options.size(), pas);
        WatchUi.requestUpdate();
    }

    // UP maintenu : défilement rapide après 0,45 s, jusqu'au relâchement.
    // Arrêt de sécurité au bout de 4 s si la montre n'envoie pas le relâchement.
    function demarrerDefilement(pas) {
        arreterDefilement();
        sens = pas;
        debutDefilement = System.getTimer();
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
        if (Boutons.ecart(debutDefilement, System.getTimer()) > 4000) {
            arreterDefilement();
            return;
        }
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
        Dessin.fond(dc);
        dessinerTitre(dc);
        var n = options.size();
        // deux choix : l'autre une seule fois, à sa place dans la liste
        if (n > 2 || (n == 2 && index == 1)) {
            dessinerVoisin(dc, options[Liste.suivant(index, n, -1)], numeros ? 98 : 106);
        }
        if (n > 2 || (n == 2 && index == 0)) {
            dessinerVoisin(dc, options[Liste.suivant(index, n, 1)], numeros ? 322 : 312);
        }
        dessinerChoisi(dc, options[index]);
        if (n > 3 && !numeros) {
            dessinerBarre(dc, n);
        }
    }

    // Rappel de BACK à la place du titre, le temps du second appui.
    function dessinerTitre(dc) {
        if (Boutons.ecart(rappelDebut, System.getTimer()) < Retour.DELAI_DOUBLE) {
            Dessin.ligneLarge(dc, 48, 30, "Encore BACK : retour", Couleurs.ORANGE);
        } else if (logo != null) {
            dc.drawBitmap((dc.getWidth() - logo.getWidth()) / 2, 16, logo);
        } else {
            Dessin.ligneLarge(dc, 48, 30, titre, (couleurTitre == null) ? Couleurs.GRIS : couleurTitre);
        }
    }

    // Le plus grand possible, dans sa couleur s'il en a une.
    function dessinerChoisi(dc, o) {
        var couleur = (o[3] == null) ? Graphics.COLOR_WHITE : o[3];
        // place pour la barre de défilement
        var bord = (options.size() > 3) ? Dessin.A_COTE_ANNEAU : Dessin.SANS_ANNEAU;
        if (numeros) {
            Dessin.ligneLarge(dc, 210, 190, o[1], couleur);
        } else if (o[2] == null) {
            Dessin.ligneBord(dc, 207, 110, o[1], couleur, bord);
        } else {
            Dessin.ligneBord(dc, 190, 84, o[1], couleur, bord);
            Dessin.ligneLarge(dc, 252, 30, o[2], Couleurs.GRIS);
        }
    }

    function dessinerVoisin(dc, o, y) {
        Dessin.ligneLarge(dc, y, numeros ? 50 : 38, o[1], (o[3] == null) ? Couleurs.GRIS : Couleurs.assombrir(o[3]));
    }

    // Position dans la liste, sur le bord droit (arc entre 2 h et 4 h).
    function dessinerBarre(dc, n) {
        var c = dc.getWidth() / 2;
        var r = c - 5;
        dc.setPenWidth(6);
        dc.setColor(Couleurs.PISTE, Graphics.COLOR_TRANSPARENT);
        dc.drawArc(c, c, r, Graphics.ARC_CLOCKWISE, 35, 325);
        var debut = 35 - 70 * index / n;
        var fin = 35 - 70 * (index + 1) / n;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawArc(c, c, r, Graphics.ARC_CLOCKWISE, (debut + 360) % 360, (fin + 360) % 360);
        dc.setPenWidth(1);
    }
}

class ListeDelegate extends DelegueStartBack {

    var vue;
    var rappel;
    var maintien;   // saisie : un appui sur BACK seul ne revient pas en arrière
    var racine;     // première vue de l'appli (accueil) : BACK quitte l'appli

    function initialize(v, methode, backMaintenu) {
        DelegueStartBack.initialize();
        vue = v;
        rappel = methode;
        maintien = backMaintenu;
        racine = false;
    }

    function appuiStart() {
        vue.arreterDefilement();
        rappel.invoke(vue.options[vue.index][0]);
    }

    // Menu : retour tout de suite. Saisie : rappel au premier appui, retour au
    // second (moins de 3 s).
    function appuiBack() {
        if (!maintien || Retour.secondAppui(System.getTimer())) {
            retour();
        } else {
            vue.afficherRappel();
        }
    }

    function actionBackMaintenu() {
        return maintien ? method(:retour) : null;
    }

    function retour() {
        vue.arreterDefilement();
        if (racine) {
            System.exit();
        }
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
    }

    function onKeyPressed(evenement) {
        if (evenement.getKey() == WatchUi.KEY_UP) {
            vue.demarrerDefilement(-1);
        }
        return DelegueStartBack.onKeyPressed(evenement);
    }

    function onKeyReleased(evenement) {
        if (evenement.getKey() == WatchUi.KEY_UP) {
            vue.arreterDefilement();
        }
        return DelegueStartBack.onKeyReleased(evenement);
    }

    function onPreviousPage() {
        vue.deplacer(-1);
        return true;
    }

    function onNextPage() {
        vue.deplacer(1);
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

    // remplacer = true : remplace la vue courante, sinon s'empile dessus.
    function afficher(titre, options, depart, rappel, remplacer, maintien, numeros) {
        Liste.ouvrir(new ListeView(titre, options, depart, numeros), rappel, remplacer, maintien);
    }

    function ouvrir(vue, rappel, remplacer, maintien) {
        var delegue = new ListeDelegate(vue, rappel, maintien);
        if (remplacer) {
            WatchUi.switchToView(vue, delegue, WatchUi.SLIDE_IMMEDIATE);
        } else {
            WatchUi.pushView(vue, delegue, WatchUi.SLIDE_IMMEDIATE);
        }
    }
}
