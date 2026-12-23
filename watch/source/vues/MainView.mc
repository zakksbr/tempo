import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time;
import Toybox.WatchUi;

// Écran principal, en cadran (maquettes 01, 02, 07 et 09).
//   anneau : avancement de la période, du temps additionnel ou de la pause ;
//            orange et plus épais pendant un arrêt ; GPS avant le coup d'envoi
//   haut   : période, puis message, exclusions et blessures, ou consigne
//   milieu : chrono cumulé, qui ne s'arrête jamais
//   bas    : score, puis arrêts, fin annoncée ou heure de reprise
// Tirs au but et fin du match : EcranTirsAuBut et EcranFin.
class MainView extends WatchUi.View {

    const Y_PERIODE = 55;
    const Y_INFO = 95;
    const Y_CHRONO = 180;
    const Y_SCORE = 291;
    const Y_BAS = 346;

    function initialize() {
        View.initialize();
    }

    function onShow() {
        getApp().ecranLibre = true;
    }

    // Écran quitté (menu, saisie, musique) : plus d'action BACK en attente.
    function onHide() {
        getApp().ecranLibre = false;
        Retour.annuler();
    }

    function onUpdate(dc) {
        var app = getApp();
        var match = app.match;
        var maintenant = Time.now().value();
        Dessin.fond(dc);
        if (match.etat == Etat.TERMINE) {
            EcranFin.dessiner(dc, match);
        } else if (match.etat == Etat.TAB) {
            EcranTirsAuBut.dessiner(dc, match);
        } else if (match.etat == Etat.EN_JEU && match.periode().taEnAttente()) {
            dessinerTempsAdditionnel(dc, match.periode(), maintenant);
        } else {
            dessinerAnneau(dc, app, match, maintenant);
            dessinerHaut(dc, app, match, maintenant);
            dessinerChrono(dc, match, maintenant);
            dessinerScore(dc, match);
            dessinerBas(dc, app, match, maintenant);
        }
    }

    function dessinerAnneau(dc, app, match, maintenant) {
        if (match.etat == Etat.AVANT) {
            Dessin.anneau(dc, app.enregistrement.niveauGps() / 4.0, app.enregistrement.couleurGps(), Dessin.ANNEAU);
        } else if (match.etat == Etat.EN_JEU) {
            dessinerAnneauJeu(dc, match.periode(), maintenant);
        } else if (match.attenteReprise()) {
            Dessin.anneau(dc, 0.0, Couleurs.PISTE, Dessin.ANNEAU);
        } else {
            Dessin.anneau(dc, match.dureePause(maintenant) / (Categories.DUREE_MI_TEMPS * 60.0),
                pauseDepassee(match, maintenant) ? Couleurs.ORANGE : Couleurs.BLEU_PAUSE, Dessin.ANNEAU);
        }
    }

    // Blanc jusqu'à la fin réglementaire, puis orange pour le temps additionnel annoncé.
    function dessinerAnneauJeu(dc, p, maintenant) {
        if (p.arrets.enCours()) {
            Dessin.anneau(dc, 1.0, Couleurs.ORANGE, Dessin.ANNEAU_ARRET);
            return;
        }
        var depasse = p.chrono(maintenant) - p.finReglementaire();
        if (depasse < 0 || p.taAnnonce == null) {
            Dessin.anneau(dc, p.ecoule(maintenant) / (p.duree * 60.0), Graphics.COLOR_WHITE, Dessin.ANNEAU);
        } else {
            Dessin.anneau(dc, (p.taAnnonce == 0) ? 1.0 : depasse / (p.taAnnonce * 60.0), Couleurs.ORANGE, Dessin.ANNEAU);
        }
    }

    function dessinerHaut(dc, app, match, maintenant) {
        var info = ligneInfo(match, maintenant);
        var decomptes = decomptesEnCours(match, maintenant);
        var enArret = match.etat == Etat.EN_JEU && match.periode().arrets.enCours();
        if (enArret) {
            var texte = "arrêt " + Format.court(match.periode().arrets.enCoursDepuis(maintenant));
            // plus grand quand rien d'autre n'est à afficher
            if (info == null && decomptes.size() == 0) {
                Dessin.ligne(dc, 80, 52, texte, Couleurs.ORANGE);
                return;
            }
            Dessin.ligne(dc, Y_PERIODE, 40, texte, Couleurs.ORANGE);
        } else {
            Dessin.ligne(dc, Y_PERIODE, 36, libellePeriode(match), Couleurs.GRIS);
        }
        if (match.etat == Etat.EN_JEU && app.enregistrement.niveauGps() < 3 && !enArret) {
            Dessin.ligne(dc, 29, 20, "GPS " + app.enregistrement.libelleGps(), app.enregistrement.couleurGps());
        }
        if (info != null) {
            Dessin.ligne(dc, Y_INFO, 28, info[0], info[1]);
        } else if (decomptes.size() > 0) {
            dessinerDecomptes(dc, decomptes, match.etat == Etat.PAUSE);
        } else if (match.etat == Etat.PAUSE) {
            Dessin.ligne(dc, Y_INFO, 28, "UP : changement", Couleurs.GRIS);
        }
    }

    // Période en cours, à venir, ou nature de la pause.
    function libellePeriode(match) {
        if (match.etat == Etat.EN_JEU) {
            return match.periode().libelle();
        }
        if (match.etat == Etat.AVANT || match.attenteReprise()) {
            return Periode.libelleCourt(match.periodes.size());
        }
        var pause = match.typePause();
        return (pause == 1) ? "Mi-temps" : ((pause == 2) ? "Avant prol." : "Entre prol.");
    }

    // [texte, couleur] : message, consigne pour START ou alerte ; null s'il n'y en a pas.
    function ligneInfo(match, maintenant) {
        var message = match.messageActif(maintenant);
        if (message != null) {
            return [message, Couleurs.ORANGE];
        }
        if (match.etat == Etat.AVANT || match.attenteReprise()) {
            return ["START : coup d'envoi", Graphics.COLOR_WHITE];
        }
        if (match.etat == Etat.PAUSE && !match.pauseLancee()) {
            return ["START : lancer le chrono", Graphics.COLOR_WHITE];
        }
        if (pauseDepassee(match, maintenant)) {
            return ["15 min dépassées", Couleurs.ORANGE];
        }
        return null;
    }

    // Exclusions et blessures en cours : [blessure ?, "14  6:12"].
    function decomptesEnCours(match, maintenant) {
        var items = [];
        var liste = match.blessures.liste;
        for (var i = 0; i < liste.size(); i += 1) {
            items.add([true, liste[i]["num"].toString() + "  " + Format.court(match.blessures.duree(liste[i], maintenant))]);
        }
        liste = match.exclusions.liste;
        for (var j = 0; j < liste.size(); j += 1) {
            items.add([false, liste[j]["num"].toString() + "  " + Format.court(liste[j]["restant"])]);
        }
        return items;
    }

    // Ceux qui tiennent sur la ligne ; les autres sont comptés à la fin ("+1").
    function dessinerDecomptes(dc, items, enPause) {
        var police = Polices.gras((items.size() > 2) ? 24 : 30);
        var place = Dessin.largeurA(dc, Y_INFO, 12, Dessin.A_COTE_ANNEAU);
        var montres = items.size();
        var largeur = largeurDecomptes(dc, police, items, montres);
        while (montres > 1 && largeur > place) {
            montres -= 1;
            largeur = largeurDecomptes(dc, police, items, montres);
        }
        var x = (dc.getWidth() - largeur) / 2;
        var couleur = enPause ? Couleurs.GRIS : Graphics.COLOR_WHITE;
        for (var i = 0; i < montres; i += 1) {
            if (items[i][0]) {
                Dessin.blessure(dc, x + 10, Y_INFO);
            } else {
                Dessin.carton(dc, x + 10, Y_INFO, couleur);
            }
            Dessin.texteGauche(dc, x + 26, Y_INFO, police, items[i][1], couleur);
            x += 26 + dc.getTextWidthInPixels(items[i][1], police) + 18;
        }
        if (montres < items.size()) {
            Dessin.texteGauche(dc, x, Y_INFO, police, "+" + (items.size() - montres).toString(), couleur);
        }
    }

    function largeurDecomptes(dc, police, items, montres) {
        var largeur = 18 * (montres - 1);
        for (var i = 0; i < montres; i += 1) {
            largeur += 26 + dc.getTextWidthInPixels(items[i][1], police);
        }
        if (montres < items.size()) {
            largeur += 18 + dc.getTextWidthInPixels("+" + (items.size() - montres).toString(), police);
        }
        return largeur;
    }

    // Chrono cumulé, chrono de pause en bleu clair, gris tant qu'il n'est pas lancé.
    function dessinerChrono(dc, match, maintenant) {
        var secondes = match.prochainDepart() * 60;
        var couleur = Couleurs.GRIS_FONCE;
        if (match.etat == Etat.EN_JEU) {
            secondes = match.periode().chrono(maintenant);
            couleur = Graphics.COLOR_WHITE;
        } else if (match.etat == Etat.PAUSE && !match.attenteReprise()) {
            secondes = match.dureePause(maintenant);
            if (match.pauseLancee()) {
                couleur = pauseDepassee(match, maintenant) ? Couleurs.ORANGE : Couleurs.BLEU_PAUSE;
            }
        }
        Dessin.ligne(dc, Y_CHRONO, 138, Format.chrono(secondes), couleur);
    }

    // Pause entre les prolongations au-delà de 15 min (maquette 07.4).
    function pauseDepassee(match, maintenant) {
        return match.etat == Etat.PAUSE && match.typePause() == 3
            && match.dureePause(maintenant) >= Categories.DUREE_MI_TEMPS * 60;
    }

    // Score ; en assistant, dernier changement (le score n'est pas saisi).
    function dessinerScore(dc, match) {
        if (match.etat == Etat.AVANT) {
            Dessin.affiche(dc, match, Y_SCORE, "-");
        } else if (!match.assistant()) {
            Dessin.affiche(dc, match, Y_SCORE, match.score(0).toString() + " - " + match.score(1).toString());
        } else {
            dessinerDernierChangement(dc, match);
        }
    }

    function dessinerDernierChangement(dc, match) {
        var e = match.dernierRemplacement();
        if (e == null) {
            Dessin.ligne(dc, Y_SCORE, 34, "UP : changement", Couleurs.GRIS);
            return;
        }
        Dessin.ligne(dc, Y_SCORE, 56, e["num"].toString() + " > " + e["entrant"].toString(), match.couleurs[e["eq"]]);
    }

    function dessinerBas(dc, app, match, maintenant) {
        var info = ligneBas(app, match, maintenant);
        Dessin.ligne(dc, Y_BAS, 30, info[0], info[1]);
    }

    // [texte, couleur]
    function ligneBas(app, match, maintenant) {
        if (match.etat == Etat.AVANT) {
            return ["GPS " + app.enregistrement.libelleGps(), app.enregistrement.couleurGps()];
        }
        if (match.attenteReprise()) {
            return ["pause " + Format.court(match.dureePause(maintenant)), Couleurs.BLEU_PAUSE];
        }
        if (match.etat == Etat.PAUSE) {
            return ["reprise " + Format.chrono(match.prochainDepart() * 60), Couleurs.GRIS];
        }
        if (match.assistant()) {
            var e = match.dernierRemplacement();
            return [(e == null) ? "assistant" : "à la " + e["min"] + "e", Couleurs.GRIS];
        }
        var p = match.periode();
        if (p.taAnnonce != null) {
            return ["fin à " + Format.chrono(p.finTA()), Couleurs.ORANGE];
        }
        return ["arrêts " + Format.court(p.arrets.total(maintenant)), Couleurs.ORANGE];
    }

    // Maquette 02.3 : proposition de temps additionnel, ajustable avec UP / DOWN.
    function dessinerTempsAdditionnel(dc, p, maintenant) {
        var c = dc.getWidth() / 2;
        Dessin.anneau(dc, 1.0, Graphics.COLOR_WHITE, Dessin.ANNEAU);
        Dessin.ligne(dc, 62, 34, "Temps additionnel", Couleurs.GRIS);
        Dessin.chevron(dc, c, 100, true);
        Dessin.ligne(dc, 200, 170, "+" + p.taPropose.toString(), Graphics.COLOR_WHITE);
        Dessin.chevron(dc, c, 300, false);
        Dessin.ligne(dc, 338, 30, "arrêts " + Format.court(p.arrets.total(maintenant)), Couleurs.ORANGE);
        Dessin.coche(dc, 113);
    }
}
