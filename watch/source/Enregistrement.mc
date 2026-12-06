import Toybox.Activity;
import Toybox.ActivityRecording;
import Toybox.Lang;
import Toybox.Position;
import Toybox.Sensor;

// Enregistrement de l'activité « Football » (fichier FIT) : GPS, cardio,
// vitesse et distance, synchronisée ensuite dans Garmin Connect.
class Enregistrement {

    var session;
    var gpsPret;

    function initialize() {
        session = null;
        gpsPret = false;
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
        session.start();
    }

    // Un tour par période : Garmin Connect affiche ainsi chaque mi-temps à part.
    function tour() {
        if (session != null && session.isRecording()) {
            session.addLap();
        }
    }

    function enregistrer() {
        if (session != null) {
            session.stop();
            session.save();
            session = null;
        }
    }

    function supprimer() {
        if (session != null) {
            session.stop();
            session.discard();
            session = null;
        }
    }
}
