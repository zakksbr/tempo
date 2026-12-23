// Critères de la grille JAD rangés par niveau, du plus faible au plus fort. Une ligne par
// critère ; la toucher ouvre son détail dessous.
import { NIVEAUX } from '../../regles.js';

// `niveaux` : { cle: niveau }, `detail(critere)` : ce qui s'ouvre
export default function ParNiveau({ criteres, niveaux, ouvert, onOuvrir, detail }) {
  const groupes = [
    ...NIVEAUX.map((n, i) => ({ ...n, criteres: criteres.filter((c) => niveaux[c.cle] === i + 1) })),
    { code: 'aucun', pluriel: 'Pas encore notés', criteres: criteres.filter((c) => !niveaux[c.cle]) },
  ].filter((g) => g.criteres.length > 0);

  return groupes.map((g) => (
    <section key={g.code} className="niveau">
      <h3 className={g.code}>{g.pluriel}</h3>
      <ul>
        {g.criteres.map((c) => (
          <li key={c.cle}>
            <button type="button" aria-expanded={ouvert === c.cle} onClick={() => onOuvrir(ouvert === c.cle ? null : c.cle)}>
              {c.nom}
            </button>
            {ouvert === c.cle && detail(c)}
          </li>
        ))}
      </ul>
    </section>
  ));
}
