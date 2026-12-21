import Toybox.Lang;

// Palette de l'application (voir la maquette).
module Couleurs {

    const ORANGE = 0xFFAA00;      // arrêts, temps additionnel
    const BLEU_PAUSE = 0x56CCF2;  // chrono de mi-temps
    const ROUGE = 0xEB5757;       // blessure, croix
    const VERT = 0x27AE60;        // coche, GPS prêt
    const JAUNE = 0xF2C94C;       // carton jaune
    const GRIS = 0x9A9A9A;        // textes secondaires
    const GRIS_FONCE = 0x6E6E6E;  // chrono en attente
    const PISTE = 0x2C2C2C;       // partie vide de l'anneau
    const VIDE = 0x5A5A5A;        // tirs au but à venir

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

    // Même teinte, plus sombre : choix voisins dans les listes.
    function assombrir(couleur) {
        var r = (couleur >> 16) & 0xFF;
        var v = (couleur >> 8) & 0xFF;
        var b = couleur & 0xFF;
        return ((r * 75 / 100) << 16) | ((v * 75 / 100) << 8) | (b * 75 / 100);
    }
}
