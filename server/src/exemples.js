// Ce que l'arbitre a gardé des brouillons de Qwen : ses mots d'un côté, le texte validé de
// l'autre. Les exemples les plus proches sont remontrés à Qwen au brouillon suivant.
//
//   POST /api/exemples    { note, theme, constat, a_travailler } : reprise de débriefs déjà écrits
import { horodatage } from './dates.js';
import { motsCommuns, racines } from './notes.js';
import { estUnTheme } from './regles.js';

const NOMBRE_MAX = 5;
const CARACTERES_MAX = 1500;
const LONGUEUR_NOTE_MAX = 600;

export function choisirExemples(notes, exemples) {
  const cherchees = racines(notes);
  const notees = exemples.map((e) => {
    const siennes = racines(e.note);
    return { e, proximite: motsCommuns(cherchees, siennes) / Math.sqrt(siennes.size || 1) };
  });
  // à proximité égale : d'abord ce qui a été corrigé, puis le plus récent
  notees.sort((a, b) => b.proximite - a.proximite || b.e.corrige - a.e.corrige || b.e.id - a.e.id);
  const choisis = [];
  let place = CARACTERES_MAX;
  for (const { e } of notees) {
    const taille = e.note.length + e.constat.length + e.a_travailler.length;
    if (choisis.length === NOMBRE_MAX) break;
    if (taille > place) continue;
    choisis.push(e);
    place -= taille;
  }
  return choisis;
}

export function routesExemples(app, db) {
  const inserer = db.prepare(`INSERT INTO exemples (note, theme, constat, a_travailler, corrige, cree_le)
    VALUES (:note, :theme, :constat, :a_travailler, :corrige, :cree_le)
    ON CONFLICT (note, theme) DO UPDATE SET constat = :constat, a_travailler = :a_travailler, corrige = :corrige`);

  // Un texte gardé tel que l'arbitre l'avait tapé n'apprend rien.
  function retenir({ note, theme, constat, a_travailler, corrige }) {
    if (!note || (!constat && !a_travailler) || note.length > LONGUEUR_NOTE_MAX || note === constat) return false;
    inserer.run({ note, theme, constat, a_travailler, corrige: corrige ? 1 : 0, cree_le: horodatage() });
    return true;
  }

  app.post('/api/exemples', (req, res) => {
    const texte = (cle) => String(req.body?.[cle] ?? '').trim();
    const exemple = { note: texte('note'), theme: texte('theme'), constat: texte('constat'), a_travailler: texte('a_travailler'), corrige: true };
    if (!estUnTheme(exemple.theme) || !retenir(exemple)) return res.status(400).json({ erreur: 'exemple incomplet' });
    res.status(201).json(exemple);
  });

  return {
    retenir,
    pour: (notes) => choisirExemples(notes, db.prepare('SELECT * FROM exemples').all()),
    nombre: () => db.prepare('SELECT COUNT(*) AS n FROM exemples').get().n,
  };
}
