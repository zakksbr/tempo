// Liste des matchs (maquettes 11.1 et 12) : à venir, terminés, passés sans compte rendu.
import { CATEGORIES, COMPETITIONS, PALETTE, heure, jourCourt } from '../regles.js';
import logoSymbole from '../logo-symbole.svg';

function Ligne({ m, choisi }) {
  let detail = `${CATEGORIES[m.categorie]} · ${COMPETITIONS[m.competition]}`;
  if (m.role === 1) detail += ' · Assistant';
  if (m.termine) detail = 'Timeline reçue';
  return (
    <a className={`ligne${choisi ? ' choisie' : ''}`} href={`#/match/${m.id}`}>
      <span className="date">{jourCourt(m.date)}<br />{heure(m.date)}</span>
      <span className="equipes">
        <span className="equipe"><span className="carre" style={{ background: PALETTE[m.couleur_dom] }} />{m.equipe_dom}</span>
        <span className="equipe"><span className="carre" style={{ background: PALETTE[m.couleur_ext] }} />{m.equipe_ext}</span>
        <span className="detail">{detail}</span>
      </span>
      {m.score && <span className="score">{m.score[0]}-{m.score[1]}</span>}
    </a>
  );
}

export default function ListeMatchs({ matchs, erreur, selection, grand }) {
  const sections = [
    ['À venir', (matchs ?? []).filter((m) => m.aVenir)],
    ['Terminés', (matchs ?? []).filter((m) => m.termine).reverse()],
    ['Passés sans compte rendu', (matchs ?? []).filter((m) => !m.aVenir && !m.termine).reverse()],
  ];
  return (
    <div className="liste">
      {!grand && (
        <>
          <div className="nav"><img className="symbole" src={logoSymbole} alt="Tempo" /><a className="action" href="#/nouveau">Ajouter</a></div>
          <h1 className="titre">Matchs</h1>
        </>
      )}
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      {matchs && matchs.length === 0 && <p className="vide">Aucun match. Ajoutez le prochain avec « Ajouter ».</p>}
      {sections.map(([titre, liste]) => liste.length > 0 && (
        <section key={titre}>
          <h2 className="section">{titre}</h2>
          {liste.map((m) => <Ligne key={m.id} m={m} choisi={m.id === selection} />)}
        </section>
      ))}
    </div>
  );
}
