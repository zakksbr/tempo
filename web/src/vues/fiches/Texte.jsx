// Markdown des fiches : paragraphes, listes, tableaux, gras et liens. Sur téléphone, chaque ligne de
// tableau devient un bloc, ses colonnes nommées l'une sous l'autre.
const estTableau = (l) => l.startsWith('|');
const estListe = (l) => /^(-|\d+\.)\s/.test(l);
const cellules = (l) => l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

// Pas de « ni de : seuls en bout de ligne.
export const insecable = (t) => t.replace(/« /g, '«\u00a0').replace(/ ([»:;!?])/g, '\u00a0$1');

// « Ce que je dis » se distingue du reste dans les phrases prêtes. Au début d'une ligne et suivi
// de « : », c'est ce qu'on me dit.
function Ligne({ texte }) {
  return insecable(texte).split(/(\*\*.+?\*\*|\[[^\]]+\]\(https:[^\s)]+\)|«.+?»)/).map((bout, i, bouts) => {
    if (bout.startsWith('**')) return <strong key={i}>{bout.slice(2, -2)}</strong>;
    const lien = bout.match(/^\[(.+)\]\((https:.+)\)$/);
    if (lien) return <a key={i} href={lien[2]} target="_blank" rel="noreferrer">{lien[1]}</a>;
    const entendue = i === 1 && bouts[0] === '' && bouts[2].startsWith('\u00a0:');
    if (bout.startsWith('«') && !entendue) return <span key={i} className="dite">{bout}</span>;
    return bout;
  });
}

function Tableau({ lignes }) {
  const [titres, , ...corps] = lignes.map(cellules);
  return (
    <table className="tableau-fiche">
      <thead><tr>{titres.map((t) => <th key={t} scope="col"><Ligne texte={t} /></th>)}</tr></thead>
      <tbody>
        {corps.map((ligne, i) => (
          <tr key={i}>
            {ligne.map((c, j) => (j === 0
              ? <th key={j} scope="row"><Ligne texte={c} /></th>
              : <td key={j} data-titre={titres[j]}><Ligne texte={c} /></td>))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Bloc({ lignes }) {
  if (estTableau(lignes[0])) return <Tableau lignes={lignes} />;
  if (!estListe(lignes[0])) {
    const provenance = lignes[0].startsWith('Source :');
    return <p className={provenance ? 'provenance' : undefined}><Ligne texte={lignes.join(' ')} /></p>;
  }
  const Liste = lignes[0].startsWith('-') ? 'ul' : 'ol';
  return <Liste>{lignes.map((l, i) => <li key={i}><Ligne texte={l.replace(/^(-|\d+\.)\s+/, '')} /></li>)}</Liste>;
}

// Lignes de même nature qui se suivent -> un bloc
function decouper(texte) {
  const nature = (l) => (estTableau(l) ? 'tableau' : estListe(l) ? 'liste' : 'texte');
  const blocs = [];
  let precedente = null;
  for (const ligne of texte.split('\n').map((l) => l.trim())) {
    if (!ligne) { precedente = null; continue; }
    if (nature(ligne) === precedente) blocs.at(-1).push(ligne);
    else blocs.push([ligne]);
    precedente = nature(ligne);
  }
  return blocs;
}

export default function Texte({ texte }) {
  return <div className="texte-fiche">{decouper(texte).map((lignes, i) => <Bloc key={i} lignes={lignes} />)}</div>;
}
