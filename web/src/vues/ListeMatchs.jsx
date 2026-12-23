// Liste des matchs : à venir, terminés (avec ou sans timeline de la montre).
import { useState } from 'react';
import { CATEGORIES, PALETTE, heure, jourCourt, nomDom, nomExt } from '../regles.js';
import Entete from './Entete.jsx';
import { Logo } from './Logo.jsx';
import Segments from './Segments.jsx';

const DEBRIEFS = { a_faire: 'débrief à faire', a_valider: 'débrief à valider' };
const FILTRES = ['Tous', 'À venir', 'Terminés'];

function Equipe({ nom, couleur, buts }) {
  return (
    <span className="equipe">
      <span className="carre" style={{ background: PALETTE[couleur] }} />
      <span className="nom">{nom}</span>
      {buts != null && <span className="buts">{buts}</span>}
    </span>
  );
}

function Match({ m, choisi }) {
  const details = [CATEGORIES[m.categorie], m.role === 1 && 'assistant', !m.aVenir && !m.termine && 'sans timeline'];
  const h = heure(m.date);
  return (
    <a className={`match${choisi ? ' choisi' : ''}`} href={`#/match/${m.id}${DEBRIEFS[m.debrief] ? '/debrief' : ''}`} aria-current={choisi ? 'page' : undefined}>
      <Equipe nom={nomDom(m)} couleur={m.couleur_dom} buts={m.score?.[0]} />
      <Equipe nom={nomExt(m)} couleur={m.couleur_ext} buts={m.score?.[1]} />
      <span className="quand">
        {jourCourt(m.date)}{h && ` à ${h}`}, {details.filter(Boolean).join(', ')}{DEBRIEFS[m.debrief] && <>, <span className="a-faire">{DEBRIEFS[m.debrief]}</span></>}
      </span>
    </a>
  );
}

export default function ListeMatchs({ matchs, erreur, selection, grand }) {
  const [filtre, setFiltre] = useState(0);
  const tous = matchs ?? [];
  const sections = [
    ['À venir', 1, tous.filter((m) => m.aVenir)],
    ['Terminés', 2, tous.filter((m) => !m.aVenir).reverse()],
  ].filter(([, groupe, liste]) => liste.length > 0 && (filtre === 0 || filtre === groupe));

  return (
    <div className="liste">
      {!grand && <Entete gauche={<Logo />} titre="Matchs" droite={<a className="action" href="#/nouveau">Ajouter</a>} />}
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      <Segments nom="Matchs affichés" options={FILTRES} valeur={filtre} onChoisir={setFiltre} />
      {sections.length === 0 && !erreur && <p className="vide">Aucun match ici.</p>}
      {sections.map(([titre, , liste]) => (
        <section key={titre}>
          <h2>{titre}</h2>
          {liste.map((m) => <Match key={m.id} m={m} choisi={m.id === selection} />)}
        </section>
      ))}
    </div>
  );
}
