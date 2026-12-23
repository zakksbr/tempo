// Quiz de révision : les questions et ce que l'arbitre a répondu. Les questions ne sont que dans
// la base, pas dans le dépôt.
//
//   GET  /api/quiz                   toutes les questions, avec la dernière réponse donnée
//   POST /api/quiz                   { theme, question, choix, explication, source, ordre } : reprise
//   POST /api/quiz/:id/reponses      { juste }
import { horodatage } from './dates.js';

const CHOIX_MAX = 5;
const TEXTE_MAX = 3000;

const texteDe = (valeur) => (typeof valeur === 'string' ? valeur.trim() : '');

export function routesQuiz(app, db) {
  // « juste » : résultat de la dernière réponse, null si la question n'a jamais été vue.
  const LIRE = `SELECT q.*, r.juste, r.le FROM questions q
    LEFT JOIN reponses_quiz r ON r.id = (SELECT max(id) FROM reponses_quiz WHERE question_id = q.id)`;
  const versApi = ({ juste, choix, ...q }) => ({ ...q, choix: JSON.parse(choix), juste: juste == null ? null : juste === 1 });
  const lire = db.prepare(`${LIRE} WHERE q.id = ?`);

  app.get('/api/quiz', (req, res) => res.json(db.prepare(`${LIRE} ORDER BY q.ordre, q.id`).all().map(versApi)));

  // Le premier choix est le bon, l'écran les mélange. Sans choix, la question est ouverte.
  // Relançable : la question garde ses réponses.
  app.post('/api/quiz', (req, res) => {
    const [theme, question, explication, source] = ['theme', 'question', 'explication', 'source'].map((cle) => texteDe(req.body?.[cle]));
    const choix = Array.isArray(req.body?.choix) ? req.body.choix.map(texteDe) : [];
    const complete = theme && question && explication && source && choix.every(Boolean) && choix.length !== 1;
    if (!complete || choix.length > CHOIX_MAX || new Set(choix).size !== choix.length || [question, explication, ...choix].some((t) => t.length > TEXTE_MAX)) {
      return res.status(400).json({ erreur: 'question incomplète' });
    }
    const { id } = db.prepare(`INSERT INTO questions (theme, question, choix, explication, source, ordre) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT (question) DO UPDATE SET theme = excluded.theme, choix = excluded.choix, explication = excluded.explication,
        source = excluded.source, ordre = excluded.ordre RETURNING id`).get(theme, question, JSON.stringify(choix), explication, source, Number(req.body.ordre) || 0);
    res.status(201).json(versApi(lire.get(id)));
  });

  app.post('/api/quiz/:id/reponses', (req, res) => {
    const id = Number(req.params.id);
    if (!lire.get(id)) return res.status(404).json({ erreur: 'question introuvable' });
    if (typeof req.body?.juste !== 'boolean') return res.status(400).json({ erreur: 'réponse illisible' });
    db.prepare('INSERT INTO reponses_quiz (question_id, juste, le) VALUES (?, ?, ?)').run(id, req.body.juste ? 1 : 0, horodatage());
    res.status(201).json(versApi(lire.get(id)));
  });
}
