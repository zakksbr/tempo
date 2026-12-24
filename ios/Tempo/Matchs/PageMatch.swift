import SwiftUI
import TempoKit

/// Match affiché et saisie en cours : une relecture du serveur ne touche pas au texte qui s'écrit.
@MainActor
@Observable
final class ModeleMatch {
    let id: Int
    let donnee: Donnee<DetailMatch>
    private(set) var etat = EtatSaisie.repos
    /// Notes à chaud affichées, une fois le match reçu.
    private(set) var bilan: Bilan?

    /// Dernier texte connu du serveur.
    @ObservationIgnored private var recu = ""
    /// Vrai tant que le serveur n'a pas reçu ce qui est affiché.
    @ObservationIgnored private var enAttente = false
    @ObservationIgnored private var frappes = 0
    @ObservationIgnored private var enregistrement: Enregistrement<Bilan>?
    @ObservationIgnored private var api: Api?
    @ObservationIgnored private var ecriture: Task<Void, Never>?

    init(id: Int) {
        self.id = id
        donnee = Donnee(.match(id))
    }

    var detail: DetailMatch? { donnee.valeur }

    func relire(_ tempo: Tempo) async {
        preparer(tempo.api)
        if enAttente { await enregistrer() }
        let avant = frappes
        await donnee.relire(tempo.api)
        let brouillon = await tempo.api.brouillon(match: id)
        // une saisie a pu commencer, et même finir, pendant ces lectures
        guard let m = detail?.match, !enAttente, avant == frappes else { return }
        recu = m.bilan
        if let brouillon {
            // notes écrites sans réseau lors d'un passage précédent
            let repris = brouillon.reprendre(serveur: m.bilan)
            (bilan, enAttente) = (repris, true)
            enregistrement?.noter(repris)
        } else {
            bilan = Bilan(texte: m.bilan, ressenti: m.ressenti)
        }
    }

    private func preparer(_ api: Api) {
        guard enregistrement == nil else { return }
        self.api = api
        enregistrement = Enregistrement(envoyer: { [id] in try await api.noterBilan(id, $0) }, surEtat: { [weak self] in self?.noter($0) })
    }

    private func noter(_ etat: EtatSaisie) {
        self.etat = etat
        guard etat == .enregistre else { return }
        (recu, enAttente) = (bilan?.texte ?? "", false)
        ecrire(nil)
    }

    func changer(_ nouveau: Bilan) {
        guard nouveau != bilan else { return }
        (bilan, enAttente) = (nouveau, true)
        frappes += 1
        ecrire(Brouillon(depart: recu, bilan: nouveau))
        enregistrement?.noter(nouveau)
    }

    /// Garde ou efface le brouillon, dans l'ordre des frappes.
    private func ecrire(_ brouillon: Brouillon?) {
        guard let api else { return }
        let precedente = ecriture
        ecriture = Task { [id] in
            await precedente?.value
            if let brouillon { await api.garder(brouillon, match: id) } else { await api.oublierBrouillon(match: id) }
        }
    }

    /// Envoie la saisie en attente, sans attendre le délai habituel.
    func enregistrer() async { await enregistrement?.vider() }

    func finirLaSaisie() {
        guard enAttente else { return }
        Task { await enregistrer() }
    }

    func remplacer(_ nouveau: DetailMatch) { donnee.remplacer(nouveau) }

    func changerNotes(_ notes: [Note]) {
        guard var d = detail else { return }
        d.notes = notes
        donnee.remplacer(d)
    }
}
