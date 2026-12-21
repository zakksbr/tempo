// Nouveau match ou modification (maquettes 11.3 et 12.2).
import { useState } from 'react';
import { CATEGORIES, COMPETITIONS, NOMS_COULEURS, PALETTE, ROLES, dureeParDefaut } from '../regles.js';

function vide() {
  const demain = new Date(Date.now() + 24 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return {
    date: `${demain.getFullYear()}-${p(demain.getMonth() + 1)}-${p(demain.getDate())}T15:00`,
    stade: '', equipe_dom: '', equipe_ext: '', nom_dom: '', nom_ext: '', couleur_dom: 0, couleur_ext: 4,
    competition: 0, categorie: 1, duree: 45, carton_blanc: true, role: 0, notes: '',
  };
}

function Couleurs({ valeur, onChoisir, nom }) {
  return (
    <div className="couleurs" role="radiogroup" aria-label={`Couleur ${nom}`}>
      {PALETTE.map((c, i) => (
        <button key={c} type="button" role="radio" aria-checked={valeur === i} aria-label={NOMS_COULEURS[i]}
          className={valeur === i ? 'choisie' : ''} style={{ background: c }} onClick={() => onChoisir(i)} />
      ))}
    </div>
  );
}

function Segments({ options, valeur, onChoisir, nom }) {
  return (
    <div className="segments" role="radiogroup" aria-label={nom}>
      {options.map((o, i) => (
        <button key={o} type="button" role="radio" aria-checked={valeur === i}
          className={valeur === i ? 'actif' : ''} onClick={() => onChoisir(i)}>{o}</button>
      ))}
    </div>
  );
}

// Nom complet pour le dashboard, abréviation choisie pour la montre, couleur.
function SaisieEquipe({ titre, cle, f, maj }) {
  const nom = `nom_${cle}`;
  const abreviation = `equipe_${cle}`;
  return (
    <fieldset className="saisie-equipe">
      <legend>{titre}</legend>
      <div className="champ"><label htmlFor={nom}>Nom complet</label>
        <input id={nom} value={f[nom] ?? ''} onChange={(e) => maj(nom)(e.target.value)} maxLength={60} placeholder="Facultatif" /></div>
      <div className="champ"><label htmlFor={abreviation}>Abréviation</label>
        <input id={abreviation} value={f[abreviation]} onChange={(e) => maj(abreviation)(e.target.value.toUpperCase())}
          maxLength={6} placeholder="Sur la montre" required /></div>
      <Couleurs nom={titre.toLowerCase()} valeur={f[`couleur_${cle}`]} onChoisir={maj(`couleur_${cle}`)} />
    </fieldset>
  );
}

export default function Formulaire({ initial, attente, grand, onEnregistrer, onAnnuler }) {
  const [f, setF] = useState(() => (initial ? { ...initial } : vide()));
  const [erreur, setErreur] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  if (attente) return <p className="vide">Chargement…</p>;

  const maj = (cle) => (valeur) => setF((x) => ({ ...x, [cle]: valeur }));
  const champ = (cle) => (e) => maj(cle)(e.target.value);

  async function valider(e) {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    try {
      await onEnregistrer({ ...f, duree: Number(f.duree) });
    } catch (err) {
      setErreur(err.message);
      setEnvoi(false);
    }
  }

  const gauche = (
    <div>
      <div className="champ"><label htmlFor="date">Date et heure</label>
        <input id="date" type="datetime-local" value={f.date} onChange={champ('date')} required /></div>
      <div className="champ"><label htmlFor="stade">Stade</label>
        <input id="stade" value={f.stade} onChange={champ('stade')} maxLength={80} placeholder="Facultatif" /></div>
      <SaisieEquipe titre="Domicile" cle="dom" f={f} maj={maj} />
      <SaisieEquipe titre="Extérieur" cle="ext" f={f} maj={maj} />
    </div>
  );

  const droite = (
    <div>
      <Segments nom="Compétition" options={COMPETITIONS} valeur={f.competition} onChoisir={maj('competition')} />
      <div className="champ"><label htmlFor="cat">Catégorie</label>
        <select id="cat" value={f.categorie} onChange={(e) => {
          const categorie = Number(e.target.value);
          setF((x) => ({ ...x, categorie, duree: dureeParDefaut(categorie) }));
        }}>
          {CATEGORIES.map((c, i) => <option key={c} value={i}>{c}</option>)}
        </select></div>
      <div className="champ"><label htmlFor="duree">Durée d'une période (min)</label>
        <input id="duree" type="number" min={20} max={60} value={f.duree} onChange={champ('duree')} /></div>
      <div className="champ"><label htmlFor="blanc">Carton blanc</label>
        <input id="blanc" type="checkbox" checked={f.carton_blanc} onChange={(e) => maj('carton_blanc')(e.target.checked)} /></div>
      <Segments nom="Rôle" options={ROLES} valeur={f.role} onChoisir={maj('role')} />
      <div className="champ colonne"><label htmlFor="notes">Notes</label>
        <textarea id="notes" rows={3} value={f.notes} onChange={champ('notes')} maxLength={500}
          placeholder="Numéro de match, consignes… (aucun nom de joueur)" /></div>
    </div>
  );

  return (
    <form className="formulaire" onSubmit={valider}>
      <div className="nav">
        <button type="button" className="action" onClick={onAnnuler}>Annuler</button>
        <button type="submit" className="action fort" disabled={envoi}>Enregistrer</button>
      </div>
      <h1 className="titre petit">{initial ? 'Modifier le match' : 'Nouveau match'}</h1>
      {erreur && <p className="erreur">{erreur}</p>}
      {grand ? <div className="colonnes">{gauche}{droite}</div> : <>{gauche}{droite}</>}
    </form>
  );
}
