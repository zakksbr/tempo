// Données physiques d'un match, calculées depuis le fichier Garmin (gps.js).
//
//   GET    /api/matchs/:id/physique          analyse, ou null sans fichier qui couvre le match
//   PUT    /api/matchs/:id/trace             fichier .tcx ou .gpx (corps de la requête, en texte)
//   PUT    /api/matchs/:id/trace/reglages    vraies heures des périodes, position du terrain
//   DELETE /api/matchs/:id/trace             fichier retiré
import express from 'express';
import { heureLocale, horodatage } from './dates.js';
import { analyser, lireTrace, periodesParDefaut, placeA } from './gps.js';
import { validerTerrain } from './regles.js';

const TAILLE_MAX = '20mb';
const pointsPendant = (points, p) => points.filter((x) => x.t >= p.debut && x.t <= p.fin).length;
const secondes = (hms) => hms.split(':').reduce((t, x) => t * 60 + Number(x), 0);

// Ajoute les routes et renvoie `analyse(id)`, utile aux autres modules.
export function routesPhysique(app, db, compteRenduDe) {
  const lireMatch = db.prepare('SELECT * FROM matchs WHERE id = ?');
  const lireTraceDe = db.prepare('SELECT * FROM traces WHERE match_id = ?');

  function trace(id) {
    const ligne = lireTraceDe.get(id);
    return ligne && {
      nom: ligne.nom,
      points: JSON.parse(ligne.points),
      tours: JSON.parse(ligne.tours),
      periodes: JSON.parse(ligne.periodes),
      terrain: JSON.parse(ligne.terrain),
    };
  }

  // Événements horodatés par la montre pendant le match. Un match reconstitué ne
  // connaît que des minutes, comme un événement saisi dans le dashboard : trop imprécis
  // pour en déduire une position.
  function placesDesEvenements(points, cr) {
    if (!cr || cr.reconstitue || (cr.periodes ?? []).some((p) => p.arrets == null)) return [];
    return (cr.journal ?? [])
      .filter((e) => (e.type === 'but' || e.type === 'carton') && !e.saisi)
      .map((e) => ({ type: e.type, couleur: e.c ?? null, eq: e.eq, num: e.num, minute: e.min, place: placeA(points, e.ts) }))
      .filter((e) => e.place);
  }

  // L'analyse relit des milliers de points : elle est gardée tant que rien n'a changé.
  const lireVersion = db.prepare('SELECT recu_le, periodes, terrain FROM traces WHERE match_id = ?');
  const analyses = new Map();

  function analyse(id) {
    const version = lireVersion.get(id);
    if (!version) return null;
    const cr = compteRenduDe(id);
    const cle = JSON.stringify([version, lireMatch.get(id).duree, cr?.ligne.id, cr?.ligne.journal_corrige]);
    if (analyses.get(id)?.cle !== cle) analyses.set(id, { cle, resultat: calculer(id, cr?.contenu) });
    return analyses.get(id).resultat;
  }

  function calculer(id, cr) {
    const t = trace(id);
    const periodes = t.periodes ?? periodesParDefaut(cr, t.tours, t.points);
    const resultat = analyser({ points: t.points, periodes, terrain: t.terrain, minutesParPeriode: lireMatch.get(id).duree });
    if (!resultat) return null; // compte rendu reçu après le fichier, qui ne couvre pas le match
    return {
      fichier: t.nom,
      periodes: periodes.map((p) => ({ debut: heureLocale(p.debut), fin: heureLocale(p.fin) })),
      enregistrement: { debut: heureLocale(t.points[0].t), fin: heureLocale(t.points.at(-1).t) },
      evenements: placesDesEvenements(t.points, cr),
      ...resultat,
    };
  }

  // "16:11:50" -> secondes Unix, le jour de l'enregistrement.
  function versInstant(hms, points) {
    return points[0].t + secondes(hms) - secondes(heureLocale(points[0].t));
  }

  function lirePeriodes(corps, points) {
    if (!Array.isArray(corps) || corps.length < 1 || corps.length > 4) return null;
    if (!corps.every((p) => [p?.debut, p?.fin].every((h) => /^\d{2}:\d{2}:\d{2}$/.test(h ?? '')))) return null;
    const periodes = corps.map((p) => ({ debut: versInstant(p.debut, points), fin: versInstant(p.fin, points) }));
    const enOrdre = periodes.every((p, i) => p.fin > p.debut && (i === 0 || p.debut >= periodes[i - 1].fin));
    const enregistrees = periodes.every((p) => pointsPendant(points, p) > 1);
    return enOrdre && enregistrees ? periodes : null;
  }

  app.get('/api/matchs/:id/physique', (req, res) => {
    const id = Number(req.params.id);
    if (!lireMatch.get(id)) return res.status(404).json({ erreur: 'match introuvable' });
    res.json(analyse(id));
  });

  app.put('/api/matchs/:id/trace', express.text({ type: () => true, limit: TAILLE_MAX }), (req, res) => {
    const id = Number(req.params.id);
    if (!lireMatch.get(id)) return res.status(404).json({ erreur: 'match introuvable' });
    const lue = typeof req.body === 'string' ? lireTrace(req.body) : null;
    if (!lue) return res.status(400).json({ erreur: 'aucun point GPS dans ce fichier : il faut un export .tcx ou .gpx de Garmin Connect' });
    const periodes = periodesParDefaut(compteRenduDe(id)?.contenu, lue.tours, lue.points);
    if (!periodes.some((p) => pointsPendant(lue.points, p) > 1)) return res.status(400).json({ erreur: 'ce fichier n\'a aucun point GPS pendant le match' });
    db.prepare(`INSERT INTO traces (match_id, nom, recu_le, points, tours) VALUES (:id, :nom, :recu_le, :points, :tours)
      ON CONFLICT (match_id) DO UPDATE SET nom = :nom, recu_le = :recu_le, points = :points, tours = :tours, periodes = 'null', terrain = 'null'`)
      .run({
        id, nom: String(req.query.nom ?? '').slice(0, 120), recu_le: horodatage(),
        points: JSON.stringify(lue.points), tours: JSON.stringify(lue.tours),
      });
    res.json(analyse(id));
  });

  app.put('/api/matchs/:id/trace/reglages', (req, res) => {
    const id = Number(req.params.id);
    const t = trace(id);
    if (!t) return res.status(404).json({ erreur: 'pas de fichier GPS pour ce match' });
    const { periodes, terrain } = req.body ?? {};
    let { periodes: periodesRetenues, terrain: terrainRetenu } = t;
    if (periodes !== undefined) {
      periodesRetenues = periodes && lirePeriodes(periodes, t.points);
      if (periodes && !periodesRetenues) return res.status(400).json({ erreur: 'heures impossibles : à vérifier avec le début et la fin de l\'enregistrement' });
    }
    if (terrain !== undefined) {
      terrainRetenu = terrain && validerTerrain(terrain);
      if (terrain && !terrainRetenu) return res.status(400).json({ erreur: 'terrain impossible' });
    }
    db.prepare('UPDATE traces SET periodes = ?, terrain = ? WHERE match_id = ?')
      .run(JSON.stringify(periodesRetenues), JSON.stringify(terrainRetenu), id);
    res.json(analyse(id));
  });

  app.delete('/api/matchs/:id/trace', (req, res) => {
    db.prepare('DELETE FROM traces WHERE match_id = ?').run(Number(req.params.id));
    res.status(204).end();
  });

  return analyse;
}
