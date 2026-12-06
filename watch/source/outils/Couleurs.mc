import Toybox.Lang;

// Palette de l'application (voir la maquette).
module Couleurs {

    const ORANGE = 0xFFAA00;      // arrêts, temps additionnel
    const BLEU_PAUSE = 0x56CCF2;  // chrono de mi-temps
    const ROUGE = 0xEB5757;       // blessure, croix
    const VERT = 0x27AE60;        // coche, GPS prêt
    const JAUNE = 0xF2C94C;       // carton jaune
    const GRIS = 0x8C8C8C;        // libellés
    const GRIS_FONCE = 0x5C5C5C;  // chrono en attente
    const TRAIT = 0x333333;       // séparateurs des champs
    const TRAIT_CLAIR = 0x555555; // tirs au but à venir

    // Couleurs proposées pour les équipes, dans l'ordre des réglages.
    function liste() {
        return [0x2F80ED, 0xEB5757, 0x27AE60, 0xF2C94C, 0xF2994A, 0xFFFFFF, 0x9B51E0, 0x828282];
    }

    function equipe(index) {
        var l = liste();
        if (index == null || index < 0 || index >= l.size()) {
            return l[0];
        }
        return l[index];
    }
}
