// Conseils, exercices ou constats hors match d'un thème : ajout, correction, suppression.
import { useState } from 'react';
import { api } from '../../api.js';
import ZoneTexte from '../ZoneTexte.jsx';

function Saisie({ initial = '', placeholder, onValider, onAnnuler, onSupprimer }) {
  const [texte, setTexte] = useState(initial);
  const [erreur, setErreur] = useState(null);

  async function valider(e) {
    e.preventDefault();
    try {
      await onValider(texte.trim());
    } catch (err) {
      setErreur(err.message);
    }
  }

  return (
    <form className="saisie-conseil" onSubmit={valider}>
      <ZoneTexte rows={2} maxLength={2000} valeur={texte} onChange={setTexte} placeholder={placeholder} aria-label={placeholder} autoFocus />
      {erreur && <p className="erreur">{erreur}</p>}
      <div>
        {onSupprimer && <button type="button" className="action danger" onClick={onSupprimer}>Supprimer</button>}
        <button type="button" className="action" onClick={onAnnuler}>Annuler</button>
        <button type="submit" className="action fort" disabled={!texte.trim()}>Enregistrer</button>
      </div>
    </form>
  );
}

export default function Conseils({ titre, theme, type, conseils, placeholder, onModifie }) {
  // identifiant du conseil en cours de correction, 'nouveau', ou null
  const [enCours, setEnCours] = useState(null);
  const siens = conseils.filter((c) => c.theme === theme && c.type === type);
  const fermer = () => { setEnCours(null); onModifie(); };

  return (
    <section>
      <div className="titre-section">
        <h2>{titre}</h2>
        {enCours !== 'nouveau' && <button type="button" className="action" onClick={() => setEnCours('nouveau')}>Ajouter</button>}
      </div>
      {enCours === 'nouveau' && (
        <Saisie placeholder={placeholder} onAnnuler={() => setEnCours(null)}
          onValider={(texte) => api.ajouterConseil({ theme, type, texte }).then(fermer)} />
      )}
      {siens.length === 0 && enCours !== 'nouveau' && <p className="vide">Rien pour l'instant.</p>}
      <ul className="conseils">
        {siens.map((c) => (
          <li key={c.id}>
            {enCours === c.id ? (
              <Saisie initial={c.texte} placeholder={placeholder} onAnnuler={() => setEnCours(null)}
                onValider={(texte) => api.modifierConseil(c.id, { texte }).then(fermer)}
                onSupprimer={() => api.supprimerConseil(c.id).then(fermer)} />
            ) : (
              <>
                {type === 'exercice' && (
                  <input type="checkbox" checked={c.fait} aria-label={`Intégré : ${c.texte}`}
                    onChange={() => api.modifierConseil(c.id, { fait: !c.fait }).then(onModifie)} />
                )}
                <button type="button" className={c.fait ? 'fait' : ''} onClick={() => setEnCours(c.id)}>{c.texte}</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
