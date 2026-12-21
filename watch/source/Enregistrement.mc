import Toybox.Activity;
import Toybox.ActivityRecording;
import Toybox.FitContributor;
import Toybox.Lang;
import Toybox.Position;
import Toybox.Sensor;

// Enregistrement de l'activité « Football » (fichier FIT) : GPS, cardio,
// vitesse et distance, synchronisée ensuite dans Garmin Connect.
// V1b : nombre de sprints ajouté au résumé de l'activité.
class Enregistrement {

    var session;
    var qualiteGps;   // Position.QUALITY_*, null tant que la montre n'a rien renvoyé
    var champSprints;

    function initialize() {
        session = null;
        qualiteGps = null;
        champSprints = null;
    }

    // Allume le GPS et le cardio dès l'ouverture de l'appli,
    // pour que le signal soit calé avant le coup d'envoi.
    // GPS + Galileo quand la montre le permet (meilleure précision du tracé),
    // sinon GPS seul.
    function activerCapteurs() {
        var options = {:acquisitionType => Position.LOCATION_CONTINUOUS};
        if (Position has :CONSTELLATION_GALILEO) {
            options[:constellations] = [Position.CONSTELLATION_GPS, Position.CONSTELLATION_GALILEO];
        }
        try {
            Position.enableLocationEvents(options, method(:surPosition));
        } catch (e) {
            Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:surPosition));
        }
        Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);
    }

    function couperCapteurs() {
        Position.enableLocationEvents(Position.LOCATION_DISABLE, method(:surPosition));
    }

    function surPosition(info) {
        majQualite(info);
    }

    // Relevé chaque seconde, au cas où la montre n'appelle pas surPosition.
    function majGps() {
        majQualite(Position.getInfo());
    }

    function majQualite(info) {
        if (info == null || info.accuracy == null) {
            return;
        }
        qualiteGps = info.accuracy;
    }

    // Étapes de l'acquisition du GPS :
    //   1 recherche des satellites (rien reçu, signal absent ou dernière position connue)
    //   2 signal faible   3 signal moyen (utilisable)   4 signal bon
    function niveauGps() {
        if (qualiteGps == null || qualiteGps < Position.QUALITY_POOR) {
            return 1;
        }
        if (qualiteGps >= Position.QUALITY_GOOD) {
            return 4;
        }
        return (qualiteGps >= Position.QUALITY_USABLE) ? 3 : 2;
    }

    function libelleGps() {
        var libelles = ["", "RECH.", "FAIBLE", "MOYEN", "OK"];
        return libelles[niveauGps()];
    }

    function couleurGps() {
        var couleurs = [Couleurs.GRIS, Couleurs.GRIS, Couleurs.ROUGE, Couleurs.ORANGE, Couleurs.VERT];
        return couleurs[niveauGps()];
    }

    // Au premier coup d'envoi.
    // Au coup d'envoi de chaque période : crée l'activité la première fois,
    // puis reprend l'enregistrement mis en pause pendant la mi-temps.
    function demarrer() {
        if (!(Toybox has :ActivityRecording)) {
            return;
        }
        if (session != null) {
            if (!session.isRecording()) {
                session.start();
            }
            return;
        }
        session = ActivityRecording.createSession({
            :name => "Football",
            :sport => Activity.SPORT_SOCCER,
            :subSport => Activity.SUB_SPORT_GENERIC
        });
        if (Toybox has :FitContributor) {
            champSprints = session.createField("sprints", 0, FitContributor.DATA_TYPE_UINT16,
                {:mesgType => FitContributor.MESG_TYPE_SESSION, :units => "sprints"});
        }
        session.start();
    }

    // Un tour par période : Garmin Connect affiche ainsi chaque mi-temps à part.
    function tour() {
        if (session != null && session.isRecording()) {
            session.addLap();
        }
    }

    // Mi-temps, pauses des prolongations, fin du match : l'enregistrement
    // (GPS, distance, cardio) s'arrête jusqu'au coup d'envoi suivant.
    // Le GPS reste allumé pour ne pas perdre le signal.
    function pause() {
        if (session != null && session.isRecording()) {
            session.stop();
        }
    }

    // Distance et cardio des périodes de jeu (enregistrement en pause le reste
    // du temps), à lire avant l'enregistrement de l'activité.
    function mesures() {
        var info = (Toybox has :Activity) ? Activity.getActivityInfo() : null;
        if (info == null) {
            return {"distance" => null, "fcMoyenne" => null, "fcMax" => null};
        }
        return {"distance" => info.elapsedDistance, "fcMoyenne" => info.averageHeartRate, "fcMax" => info.maxHeartRate};
    }

    function enregistrer(nombreSprints) {
        if (session != null) {
            if (champSprints != null) {
                champSprints.setData(nombreSprints);
            }
            pause();
            session.save();
            session = null;
            champSprints = null;
        }
    }

    function supprimer() {
        if (session != null) {
            pause();
            session.discard();
            session = null;
            champSprints = null;
        }
    }
}
