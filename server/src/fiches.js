// Fiches de l'arbitre : l'avant-match, les fautes, les séances physiques, les placements, les phrases,
// les lois du jeu et les conseils de l'accueil. Ce sont ses textes, en Markdown, avec leur schéma. Ils
// ne sont que dans la base, pas dans le dépôt.
//
//   GET  /api/fiches                     toutes les fiches, sans les schémas
//   GET  /api/fiches/:id/schema          schéma SVG
//   PUT  /api/fiches/:id                 { texte } : fiche corrigée par l'arbitre
//   POST /api/fiches                     { rubrique, groupe, titre, texte, schema?, ordre } : reprise
//   GET  /api/matchs/:id/preparation     étapes de la checklist cochées pour ce match
//   PUT  /api/matchs/:id/preparation     { etape, fait }
import { horodatage } from './dates.js';

const RUBRIQUES = ['avant', 'formation', 'physique', 'placement', 'phrase', 'loi', 'conseil'];
const TEXTE_MAX = 20_000;
const SCHEMA_MAX = 60_000;

const texteDe = (valeur) => (typeof valeur === 'string' ? valeur.trim() : '');

export function routesFiches(app, db, { lireMatch }) {
  const lire = db.prepare('SELECT * FROM fiches WHERE id = ?');
  const versApi = ({ schema, corrige_le: corrigeLe, ...f }) => ({ ...f, avecSchema: schema !== '', corrigeLe });

  app.get('/api/fiches', (req, res) => res.json(db.prepare('SELECT * FROM fiches ORDER BY ordre, id').all().map(versApi)));

  // Affiché comme une image : un script glissé dans le SVG ne s'exécute pas.
  app.get('/api/fiches/:id/schema', (req, res) => {
    const f = lire.get(Number(req.params.id));
    if (!f?.schema) return res.status(404).json({ erreur: 'pas de schéma' });
    res.type('image/svg+xml').set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox").send(f.schema);
  });

  app.put('/api/fiches/:id', (req, res) => {
    const f = lire.get(Number(req.params.id));
    const texte = texteDe(req.body?.texte);
    if (!f) return res.status(404).json({ erreur: 'fiche introuvable' });
    if (!texte || texte.length > TEXTE_MAX) return res.status(400).json({ erreur: 'texte vide ou trop long' });
    db.prepare('UPDATE fiches SET texte = ?, corrige_le = ? WHERE id = ?').run(texte, horodatage(), f.id);
    res.json(versApi(lire.get(f.id)));
  });

  // Reprise relançable : une fiche que l'arbitre a corrigée garde son texte.
  app.post('/api/fiches', (req, res) => {
    const { rubrique, ordre } = req.body ?? {};
    const [groupe, titre, texte, schema] = ['groupe', 'titre', 'texte', 'schema'].map((cle) => texteDe(req.body?.[cle]));
    if (!RUBRIQUES.includes(rubrique) || !titre || !texte || texte.length > TEXTE_MAX || schema.length > SCHEMA_MAX) {
      return res.status(400).json({ erreur: 'fiche incomplète' });
    }
    db.prepare(`INSERT INTO fiches (rubrique, groupe, titre, texte, schema, ordre) VALUES (:rubrique, :groupe, :titre, :texte, :schema, :ordre)
      ON CONFLICT (rubrique, groupe, titre) DO UPDATE SET schema = :schema, ordre = :ordre,
        texte = CASE WHEN corrige_le IS NULL THEN :texte ELSE texte END`).run({ rubrique, groupe, titre, texte, schema, ordre: Number(ordre) || 0 });
    res.status(201).json(versApi(db.prepare('SELECT * FROM fiches WHERE rubrique = ? AND groupe = ? AND titre = ?').get(rubrique, groupe, titre)));
  });

  // ---- Checklist d'un match ----

  const cochees = (id) => db.prepare('SELECT etape FROM preparation WHERE match_id = ?').all(id).map((e) => e.etape);

  app.get('/api/matchs/:id/preparation', (req, res) => res.json(cochees(Number(req.params.id))));

  app.put('/api/matchs/:id/preparation', (req, res) => {
    const id = Number(req.params.id);
    const etape = texteDe(req.body?.etape).slice(0, 500);
    if (!lireMatch(id)) return res.status(404).json({ erreur: 'match introuvable' });
    if (!etape) return res.status(400).json({ erreur: 'étape vide' });
    if (req.body.fait) db.prepare('INSERT OR IGNORE INTO preparation (match_id, etape) VALUES (?, ?)').run(id, etape);
    else db.prepare('DELETE FROM preparation WHERE match_id = ? AND etape = ?').run(id, etape);
    res.json(cochees(id));
  });
}
