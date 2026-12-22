// Observations d'un même groupe : une phrase chiffrée, et les matchs qui la justifient.
import { useState } from 'react';
import { THEMES, jourCourt, nomDom, nomExt } from '../../regles.js';

const EVOLUTIONS = { recul: 'en recul', progres: 'en progrès', acquis: 'acquis' };

function Observation({ o, matchs }) {
  const [ouvert, setOuvert] = useState(false);
  const sources = matchs.filter((m) => o.matchs.includes(m.id)).reverse();
  const parThemes = THEMES.some((t) => t.cle === o.theme);
  return (
    <li className="observation">
      <strong>{o.titre}{EVOLUTIONS[o.sens] && <>, <span className={`evolution-${o.sens}`}>{EVOLUTIONS[o.sens]}</span></>}</strong>
      <p>{o.texte}</p>
      <span className="liens">
        {sources.length > 0 && (
          <button type="button" className="action" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)}>
            {ouvert ? 'Masquer les matchs' : `Voir ${sources.length > 1 ? `les ${sources.length} matchs` : 'le match'}`}
          </button>
        )}
        {parThemes && <a className="action" href={`#/debriefs/themes/${o.theme}`}>Constats et exercices</a>}
      </span>
      {ouvert && (
        <ul className="sources">
          {sources.map((m) => <li key={m.id}><a href={`#/match/${m.id}`}>{nomDom(m)} - {nomExt(m)}<span className="precision">{jourCourt(m.date)}</span></a></li>)}
        </ul>
      )}
    </li>
  );
}

export default function Observations({ titre, observations, matchs }) {
  if (observations.length === 0) return null;
  return (
    <section>
      <h2>{titre}</h2>
      <ul className="observations">{observations.map((o) => <Observation key={o.cle} o={o} matchs={matchs} />)}</ul>
    </section>
  );
}
