import Toybox.Attention;
import Toybox.Lang;

// Vibrations : une forme différente par type d'alerte (BNF-06).
module Alertes {

    function vibrer(motif) {
        if (Attention has :vibrate) {
            Attention.vibrate(motif);
        }
    }

    // Saisie enregistrée.
    function courte() {
        vibrer([new Attention.VibeProfile(100, 200)]);
    }

    // Rappel de concentration : deux impulsions brèves, plus légères que les alertes.
    function rappel() {
        vibrer([
            new Attention.VibeProfile(100, 120),
            new Attention.VibeProfile(0, 120),
            new Attention.VibeProfile(100, 120)
        ]);
    }

    // 10 min avant la fin d'une période, 10 min de pause.
    function longue() {
        vibrer([new Attention.VibeProfile(100, 1000)]);
    }

    // Fin du temps réglementaire.
    function double() {
        vibrer([
            new Attention.VibeProfile(100, 350),
            new Attention.VibeProfile(0, 200),
            new Attention.VibeProfile(100, 350)
        ]);
    }

    // Fin d'un chrono de blessure ou d'une exclusion : trois vibrations longues.
    function finChrono() {
        vibrer([
            new Attention.VibeProfile(100, 700),
            new Attention.VibeProfile(0, 250),
            new Attention.VibeProfile(100, 700),
            new Attention.VibeProfile(0, 250),
            new Attention.VibeProfile(100, 700)
        ]);
    }

    // Fin du temps additionnel annoncé.
    function triple() {
        vibrer([
            new Attention.VibeProfile(100, 300),
            new Attention.VibeProfile(0, 150),
            new Attention.VibeProfile(100, 300),
            new Attention.VibeProfile(0, 150),
            new Attention.VibeProfile(100, 300)
        ]);
    }
}
