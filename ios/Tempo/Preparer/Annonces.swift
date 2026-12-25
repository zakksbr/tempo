import AudioToolbox
import AVFoundation

/// Voix de l'iPhone, entendue même en mode silencieux et dans les écouteurs. La musique baisse le temps d'un mot.
@MainActor
final class Annonces: NSObject, AVSpeechSynthesizerDelegate {
    private let voix = AVSpeechSynthesizer()
    private var derniere: AVSpeechUtterance?

    override init() {
        super.init()
        voix.delegate = self
    }

    static func vibrer() { AudioServicesPlaySystemSound(kSystemSoundID_Vibrate) }

    func dire(_ texte: String) {
        voix.stopSpeaking(at: .immediate)
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .voicePrompt, options: .duckOthers)
        try? session.setActive(true)
        let phrase = AVSpeechUtterance(string: texte)
        phrase.voice = AVSpeechSynthesisVoice(language: "fr-FR")
        derniere = phrase
        voix.speak(phrase)
    }

    func taire() { voix.stopSpeaking(at: .immediate) }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) { finie(ObjectIdentifier(utterance)) }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) { finie(ObjectIdentifier(utterance)) }

    nonisolated private func finie(_ phrase: ObjectIdentifier) {
        Task { @MainActor in rendreLeSon(apres: phrase) }
    }

    /// Sauf si une autre annonce a déjà commencé.
    private func rendreLeSon(apres phrase: ObjectIdentifier) {
        guard let derniere, ObjectIdentifier(derniere) == phrase else { return }
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
