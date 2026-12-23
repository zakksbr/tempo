// Onglet Progrès : les critères de la grille à travailler d'abord (tendances.js).
//
//   GET /api/progres    { priorites, debriefsRetenus }
import { prioriser, situer } from './tendances.js';

// Ajoute la route et renvoie `prioritesDuMoment()` : { niveaux, priorites }.
export function routesProgres(app, db, memoire) {
  function prioritesDuMoment() {
    const matchs = db.prepare('SELECT id, date FROM matchs ORDER BY date').all();
    const notes = db.prepare('SELECT * FROM notes').all();
    return { niveaux: situer(matchs, notes), priorites: prioriser({ matchs, notes, conseils: db.prepare('SELECT * FROM conseils').all() }) };
  }

  app.get('/api/progres', (req, res) => {
    res.json({ priorites: prioritesDuMoment().priorites, debriefsRetenus: memoire.compter() });
  });

  return prioritesDuMoment;
}
