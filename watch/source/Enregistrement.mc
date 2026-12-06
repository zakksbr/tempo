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
    var gpsPret;
    var champSprints;

    function initialize() {
        session = null;
        gpsPret = false;
        champSprints = null;
    }

    // Allume le GPS et le cardio dès l'ouverture de l'appli,
    // pour que le signal soit calé avant le coup d'envoi.
    function activerCapteurs() {
        Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:surPosition));
        Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);
    }

    function couperCapteurs() {
        Position.enableLocationEvents(Position.LOCATION_DISABLE, method(:surPosition));
    }

    function surPosition(info) {
        gpsPret = info.accuracy >= Position.QUALITY_USABLE;
    }

    // Au premier coup d'envoi.
    function demarrer() {
        if (session != null || !(Toybox has :ActivityRecording)) {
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

    function enregistrer(nombreSprints) {
        if (session != null) {
            if (champSprints != null) {
                champSprints.setData(nombreSprints);
            }
            session.stop();
            session.save();
            session = null;
            champSprints = null;
        }
    }

    function supprimer() {
        if (session != null) {
            session.stop();
            session.discard();
            session = null;
            champSprints = null;
        }
    }
}
