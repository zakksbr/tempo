import Toybox.Lang;

// Liste des numéros de 1 à 99 qui défile en boucle (maquette 03.3).
// UP maintenu : défilement rapide. BACK maintenu ou deux appuis : retour.
module NumeroPicker {

    // Remplace la vue courante par la liste des numéros ; rappel(numéro).
    function afficher(titre, rappel) {
        var options = new [99];
        for (var i = 0; i < 99; i += 1) {
            options[i] = [i + 1, (i + 1).toString(), null, null];
        }
        Liste.afficher(titre, options, 0, rappel, true, true, true);
    }
}
