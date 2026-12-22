// Onglet Débriefs : les matchs passés, ou les thèmes avec leur évolution.
import { THEMES, jourCourt, nomDom, nomExt } from '../../regles.js';
import Entete from '../Entete.jsx';
import { Logo } from '../Logo.jsx';
import Evolution from './Evolution.jsx';

function ParMatch({ matchs, selection }) {
  const passes = matchs.filter((m) => !m.aVenir).reverse();
  if (passes.length === 0) return <p className="vide">Les matchs terminés arriveront ici.</p>;
  return passes.map((m) => (
    <a key={m.id} className={`match${m.id === selection ? ' choisi' : ''}`} href={`#/debriefs/${m.id}`}>
      <span className="equipe"><span className="nom">{nomDom(m)}</span><span className="buts">{m.score?.[0]}</span></span>
      <span className="equipe"><span className="nom">{nomExt(m)}</span><span className="buts">{m.score?.[1]}</span></span>
      <span className="quand">{jourCourt(m.date)}{!m.debriefe && <>, <span className="a-faire">débrief à faire</span></>}</span>
    </a>
  ));
}

function ParTheme({ matchs, debriefs, selection }) {
  return THEMES.map((t) => (
    <a key={t.cle} className={`match${t.cle === selection ? ' choisi' : ''}`} href={`#/debriefs/themes/${t.cle}`}>
      <span className="equipe">{t.nom}</span>
      <Evolution matchs={matchs} debriefs={debriefs.filter((d) => d.theme === t.cle)} />
    </a>
  ));
}

export default function ListeDebriefs({ matchs, suivi, erreur, parTheme, selection, grand }) {
  return (
    <div className="liste">
      {!grand && <Entete gauche={<Logo />} titre="Débriefs" />}
      {erreur && <p className="erreur">Serveur injoignable : {erreur}</p>}
      <nav className="segments" aria-label="Classement des débriefs">
        <a className={parTheme ? '' : 'actif'} href="#/debriefs">Par match</a>
        <a className={parTheme ? 'actif' : ''} href="#/debriefs/themes">Par thème</a>
      </nav>
      {parTheme
        ? <ParTheme matchs={matchs} debriefs={suivi.debriefs} selection={selection} />
        : <ParMatch matchs={matchs} selection={selection} />}
    </div>
  );
}
