// Onglet Progrès : les critères de la grille à travailler d'abord (tendances.js).
//
//   GET /api/progres    { priorites, debriefsRetenus }
import { prioriser } from './tendances.js';

export function routesProgres(app, db, memoire) {
  app.get('/api/progres', (req, res) => {
    res.json({
      priorites: prioriser({
        matchs: db.prepare('SELECT id, date FROM matchs ORDER BY date').all(),
        notes: db.prepare('SELECT * FROM notes').all(),
        conseils: db.prepare('SELECT * FROM conseils').all(),
      }),
      debriefsRetenus: memoire.compter(),
    });
  });
}
