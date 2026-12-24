// Ce qui arrive, dans l'ordre : le prochain match et les échéances de la saison (examens, cours,
// dates limites), avec les jours restants. Toucher une échéance la modifie.
import { useState } from 'react';
import { api } from '../../api.js';
import { CATEGORIES, ROLES, dateLongue, jourCourt, joursAvant, nomDom, nomExt } from '../../regles.js';

function Restant({ date }) {
  const jours = joursAvant(date);
  return <span className="restant">{jours > 0 ? <><b>{jours}</b> j</> : 'auj.'}</span>;
}

function Match({ m }) {
  return (
    <>
      <Restant date={m.date} />
      <div>
        <a href={`#/match/${m.id}`}>
          <strong>{nomDom(m)} - {nomExt(m)}</strong>
          <span className="precision">{dateLongue(m.date)}</span>
          <span className="precision">{[m.stade, CATEGORIES[m.categorie], ROLES[m.role].toLowerCase()].filter(Boolean).join(', ')}</span>
        </a>
        <a className="action fort" href="#/preparer">Préparer</a>
      </div>
    </>
  );
}

function Saisie({ initiale, onEnregistrer, onSupprimer, onFermer }) {
  const [date, setDate] = useState(initiale?.date ?? '');
  const [titre, setTitre] = useState(initiale?.titre ?? '');
  const [erreur, setErreur] = useState(null);
  const envoyer = (demande) => demande.then(onFermer).catch((e) => setErreur(e.message));
  return (
    <form className="saisie-echeance" onSubmit={(e) => { e.preventDefault(); envoyer(onEnregistrer({ date, titre })); }}>
      <input type="text" value={titre} onChange={(e) => setTitre(e.target.value)} aria-label="Échéance" placeholder="Examen, date limite" maxLength={120} required />
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" required />
      {erreur && <p className="erreur">{erreur}</p>}
      <div>
        {onSupprimer && <button type="button" className="action danger" onClick={() => envoyer(onSupprimer())}>Supprimer</button>}
        <button type="button" className="action" onClick={onFermer}>Annuler</button>
        <button type="submit" className="action fort">Enregistrer</button>
      </div>
    </form>
  );
}

// `onChange(liste)` : le serveur renvoie toujours les échéances à jour.
export default function AVenir({ match, echeances, onChange }) {
  const [ouverte, setOuverte] = useState(null); // identifiant, 'nouvelle' ou null
  const fermer = () => setOuverte(null);
  // le même jour, le match passe devant
  const jour = (x) => x.date.slice(0, 10);
  const suite = [...(match ? [{ date: match.date, match }] : []), ...echeances].sort((a, b) => jour(a).localeCompare(jour(b)));

  return (
    <section className="a-venir" aria-label="À venir">
      {!match && <p className="sans-match">Aucun match prévu. <a className="action" href="#/nouveau">Ajouter un match</a></p>}
      <ul>
        {suite.map((x) => {
          if (x.match) return <li key="match" className="rencontre"><Match m={x.match} /></li>;
          if (ouverte === x.id) {
            return (
              <li key={x.id} className="ouverte">
                <Saisie initiale={x} onFermer={fermer} onEnregistrer={(e) => api.modifierEcheance(x.id, e).then(onChange)}
                  onSupprimer={() => api.supprimerEcheance(x.id).then(onChange)} />
              </li>
            );
          }
          return (
            <li key={x.id}>
              <Restant date={x.date} />
              <button type="button" onClick={() => setOuverte(x.id)}>{x.titre}<span className="precision">{jourCourt(x.date)}</span></button>
            </li>
          );
        })}
      </ul>
      {ouverte === 'nouvelle'
        ? <Saisie onEnregistrer={(e) => api.ajouterEcheance(e).then(onChange)} onFermer={fermer} />
        : <button type="button" className="action ajouter" onClick={() => setOuverte('nouvelle')}>Ajouter une échéance</button>}
    </section>
  );
}
