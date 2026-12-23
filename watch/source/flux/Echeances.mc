import Toybox.Lang;

// Échéances du match, vérifiées chaque seconde : fin de période, temps
// additionnel, pauses, exclusions et blessures. Chacune vibre une seule fois.
// Les fonctions renvoient true si l'état du match a changé (à sauvegarder).
module Echeances {

    const AVANT_LA_FIN = 600;        // s : alerte 10 min avant la fin d'une période
    const ALERTE_PAUSE = 600;        // s : vibration à 10 min de pause
    const PAUSE_DEPASSEE = 900;      // s : 15 min entre les prolongations
    const RAPPEL = 600;              // s : rappel de concentration toutes les 10 min
    const MARGE_RAPPEL = 60;         // s : pas de rappel juste avant l'alerte de fin de période
    const FIN_EXCLUSION_PROCHE = 30; // s : un rappel attend la fin de l'exclusion

    function verifier(match, maintenant) {
        var change = false;
        if (match.etat == Etat.EN_JEU) {
            change = verifierPeriode(match, maintenant);
        } else if (match.etat == Etat.PAUSE && !match.attenteReprise()) {
            change = verifierPause(match, maintenant);
        }
        // les deux décomptes sont toujours mis à jour
        change = verifierExclusions(match, maintenant) || change;
        return verifierBlessures(match, maintenant) || change;
    }

    function verifierPeriode(match, maintenant) {
        var p = match.periode();
        var c = p.chrono(maintenant);
        var change = false;
        // pas d'alerte 10 min avant la fin d'une prolongation (15 min)
        if (!p.alerte10 && !p.prolongation() && c >= p.finReglementaire() - AVANT_LA_FIN) {
            p.alerte10 = true;
            Alertes.longue();
            change = true;
        }
        if (!p.alerteReg && c >= p.finReglementaire()) {
            p.alerteReg = true;
            // en assistant, pas de compteur d'arrêts ni de temps additionnel à proposer
            if (!match.assistant()) {
                p.taPropose = p.arrets.tempsAdditionnel(maintenant);
            }
            Alertes.double();
            change = true;
        }
        var finTA = p.finTA();
        if (finTA != null && !p.alerteTA && c >= finTA) {
            p.alerteTA = true;
            Alertes.triple();
            change = true;
        }
        return change;
    }

    // Rappel de concentration toutes les 10 min de jeu : où sont les assistants, suis-je
    // dans l'axe ? Il attend que le jeu soit calme et s'arrête avant l'alerte de fin de
    // période (45 min : à 10, 20 et 30 min). Rien en assistant ni en prolongation.
    function rappeler(match, maintenant) {
        if (match.etat != Etat.EN_JEU || match.assistant()) {
            return false;
        }
        var p = match.periode();
        var ecoule = p.ecoule(maintenant);
        var rang = ecoule / RAPPEL;
        if (rang <= p.rappels || ecoule >= p.duree * 60 - AVANT_LA_FIN - MARGE_RAPPEL || occupe(match, maintenant)) {
            return false;
        }
        p.rappels = rang;
        Alertes.rappel();
        match.definirMessage("Assistants ? Axe ?", maintenant);
        return true;
    }

    // Arrêt de jeu, blessure, message à l'écran ou exclusion presque finie.
    function occupe(match, maintenant) {
        var exclusions = match.exclusions.liste;
        for (var i = 0; i < exclusions.size(); i += 1) {
            if (exclusions[i]["restant"] <= FIN_EXCLUSION_PROCHE) {
                return true;
            }
        }
        return match.periode().arrets.enCours() || match.blessures.liste.size() > 0
            || match.messageActif(maintenant) != null;
    }

    // Mi-temps et pause entre les prolongations : vibration à 10 min. Entre les
    // prolongations, alerte à 15 min, la pause continue. Rien avant les prolongations.
    function verifierPause(match, maintenant) {
        var pause = match.typePause();
        var duree = match.dureePause(maintenant);
        var change = false;
        if (pause != 2 && !match.alertePause && duree >= ALERTE_PAUSE) {
            match.alertePause = true;
            Alertes.longue();
            change = true;
        }
        if (pause == 3 && !match.alertePause15 && duree >= PAUSE_DEPASSEE) {
            match.alertePause15 = true;
            Alertes.double();
            change = true;
        }
        return change;
    }

    function verifierExclusions(match, maintenant) {
        var finies = match.exclusions.mettreAJour(maintenant, match.etat == Etat.EN_JEU);
        return annoncerFins(match, finies, "Fin d'exclusion : ", maintenant);
    }

    function verifierBlessures(match, maintenant) {
        return annoncerFins(match, match.terminerBlessures(maintenant), "Fin blessure : ", maintenant);
    }

    // Vibration et message pour chaque décompte terminé.
    function annoncerFins(match, finies, texte, maintenant) {
        for (var i = 0; i < finies.size(); i += 1) {
            Alertes.finChrono();
            match.definirMessage(texte + finies[i]["num"].toString() + " " + match.equipes[finies[i]["eq"]], maintenant);
        }
        return finies.size() > 0;
    }
}
