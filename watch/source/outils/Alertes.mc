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

    // Vérifie les échéances, appelée chaque seconde.
    // Renvoie true si l'état du match a changé (à sauvegarder).
    function verifier(match, maintenant) {
        var change = false;
        if (match.etat == Etat.EN_JEU) {
            var p = match.periode();
            var c = p.chrono(maintenant);
            // pas d'alerte 10 min avant la fin d'une prolongation (15 min)
            if (!p.alerte10 && !p.prolongation() && c >= p.finReglementaire() - 600) {
                p.alerte10 = true;
                longue();
                change = true;
            }
            if (!p.alerteReg && c >= p.finReglementaire()) {
                p.alerteReg = true;
                // en assistant, pas de compteur d'arrêts ni de temps additionnel à proposer
                if (!match.assistant()) {
                    p.taPropose = p.arrets.tempsAdditionnel(maintenant);
                }
                double();
                change = true;
            }
            var finTA = p.finTA();
            if (finTA != null && !p.alerteTA && c >= finTA) {
                p.alerteTA = true;
                triple();
                change = true;
            }
        } else if (match.etat == Etat.PAUSE && !match.attenteReprise()) {
            // mi-temps et pause entre les prolongations : vibration à 10 min ;
            // pas d'alerte avant les prolongations
            var pause = match.typePause();
            var duree = match.dureePause(maintenant);
            if (pause != 2 && !match.alertePause && duree >= 600) {
                match.alertePause = true;
                longue();
                change = true;
            }
            // entre les prolongations : alerte à 15 min, la pause continue
            if (pause == 3 && !match.alertePause15 && duree >= 900) {
                match.alertePause15 = true;
                double();
                change = true;
            }
        }
        var finies = match.exclusions.mettreAJour(maintenant, match.etat == Etat.EN_JEU);
        for (var i = 0; i < finies.size(); i += 1) {
            finChrono();
            match.definirMessage("Fin d'exclusion : " + finies[i]["num"].toString() + " "
                + match.equipes[finies[i]["eq"]], maintenant);
            change = true;
        }
        var blessures = match.terminerBlessures(maintenant);
        for (var j = 0; j < blessures.size(); j += 1) {
            finChrono();
            match.definirMessage("Fin blessure : " + blessures[j]["num"].toString() + " "
                + match.equipes[blessures[j]["eq"]], maintenant);
            change = true;
        }
        return change;
    }
}
