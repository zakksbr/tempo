import Toybox.Lang;

// États du match (voir docs/diagrammes/etats-match.uxf).
module Etat {
    const AVANT = 0;    // avant coup d'envoi
    const EN_JEU = 1;   // période en cours
    const PAUSE = 2;    // mi-temps, avant ou entre les prolongations
    const TERMINE = 3;  // match terminé
    const TAB = 4;      // séance de tirs au but (V1b)
}
