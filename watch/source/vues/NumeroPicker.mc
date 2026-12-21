import Toybox.Lang;

// Liste des numéros de 1 à 99 qui défile en boucle (maquette 03.3).
// UP maintenu : défilement rapide. BACK maintenu ou deux appuis : retour.
// La liste s'ouvre au milieu des numéros courants, pour moins d'appuis qu'en
// partant de 1 : titulaires (1 à 11) ou remplaçants (12 à 16).
module NumeroPicker {

    const DEPART = 7;
    const DEPART_REMPLACANT = 13;

    // Remplace la vue courante par la liste des numéros ; rappel(numéro).
    // quoi : "buteur", "sortant"…, affiché après le nom de l'équipe, dans sa couleur.
    function afficher(equipe, quoi, depart, rappel) {
        var match = getApp().match;
        var options = new [99];
        for (var i = 0; i < 99; i += 1) {
            options[i] = [i + 1, (i + 1).toString(), null, null];
        }
        var vue = new ListeView(match.equipes[equipe] + ", " + quoi, options, depart - 1, true);
        vue.couleurTitre = match.couleurs[equipe];
        Liste.ouvrir(vue, rappel, true, true);
    }
}
