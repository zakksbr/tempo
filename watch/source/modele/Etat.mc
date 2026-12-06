import Toybox.Lang;

// États du match (voir docs/diagrammes/etats-match.uxf).
module Etat {
    const AVANT = 0;    // avant coup d'envoi
    const EN_JEU = 1;   // période en cours
    const PAUSE = 2;    // mi-temps
    const TERMINE = 3;  // match terminé
}
