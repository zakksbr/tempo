// Un thème sur toute la saison : ses critères de la grille, exercices, conseils, puis les constats match par match.
import { CRITERES, THEMES, jourCourt, nomDom, nomExt } from '../../regles.js';
import Entete from '../Entete.jsx';
import Paragraphes from '../Paragraphes.jsx';
import Discussion from '../claude/Discussion.jsx';
import GrilleSaison from '../grille/GrilleSaison.jsx';
import Conseils from './Conseils.jsx';

export default function PageTheme({ cle, matchs, suivi, grand, onModifie }) {
  const theme = THEMES.find((t) => t.cle === cle);
  if (!theme) return <p className="erreur">Thème inconnu.</p>;
  const debriefs = suivi.debriefs.filter((d) => d.theme === cle);
  const constats = matchs
    .map((m) => ({ m, d: debriefs.find((d) => d.match_id === m.id) }))
    .filter(({ d }) => d?.constat || d?.a_travailler)
    .reverse();
  const communs = { theme: cle, conseils: suivi.conseils, onModifie };

  return (
    <div className="page-theme">
      {grand
        ? <h1>{theme.nom}</h1>
        : <Entete gauche={<a className="action" href="#/debriefs/themes">Thèmes</a>} titre={theme.nom} />}
      <GrilleSaison criteres={CRITERES.filter((c) => c.theme === cle)} matchs={matchs} suivi={suivi} />
      <Discussion key={cle} sujet={`theme-${cle}`} question="Regarde ce thème sur toute ma saison : ce qui progresse, ce qui coince, et ce que je travaille d'abord." onAjoute={onModifie} />
      <div className={grand ? 'deux-colonnes-egales' : undefined}>
        <div>
          <Conseils titre="À travailler" type="exercice" placeholder="Un réflexe ou un exercice à intégrer" {...communs} />
          <Conseils titre="Conseils" type="conseil" placeholder="Un principe à garder en tête" {...communs} />
        </div>
        <div>
          <section>
            <h2>Match par match</h2>
            {constats.length === 0 && <p className="vide">Aucun constat sur ce thème.</p>}
            {constats.map(({ m, d }) => (
              <a key={m.id} className="constat-match" href={`#/debriefs/${m.id}`}>
                <span className="tete"><strong>{nomDom(m)} - {nomExt(m)}</strong></span>
                <span className="quand">{jourCourt(m.date)}</span>
                <Paragraphes texte={d.constat} />
                {d.a_travailler && <span className="a-travailler">À travailler : {d.a_travailler}</span>}
              </a>
            ))}
          </section>
          <Conseils titre="Hors match" type="constat" placeholder="Entraînement, formation, retour d'une commission" {...communs} />
        </div>
      </div>
    </div>
  );
}
