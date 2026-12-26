// Quiz, fautes à juger et cartes de révision : les questions et ce que l'arbitre a répondu. Les questions ne sont que dans
// la base, pas dans le dépôt.
//
//   GET  /api/quiz                   toutes les questions, avec la dernière réponse donnée
//   POST /api/quiz                   { theme, question, choix, explication, source, ordre, video?, debut?, arret?, formation?, groupe? } : reprise
//   POST /api/quiz/:id/reponses      { juste, choisi? }
import { horodatage } from './dates.js';
import { texteDe } from './notes.js';

const CHOIX_MAX = 5;
const TEXTE_MAX = 3000;
const NUMERO_YOUTUBE = /^[\w-]{11}$/;

export function routesQuiz(app, db) {
  // « juste » : résultat de la dernière réponse, null si la question n'a jamais été vue.
  const LIRE = `SELECT q.*, r.juste, r.le, r.choisi FROM questions q
    LEFT JOIN reponses_quiz r ON r.id = (SELECT max(id) FROM reponses_quiz WHERE question_id = q.id)`;
  const versApi = ({ juste, choix, formation, choisi, ...q }) => ({ ...q, choix: JSON.parse(choix), formation: formation === 1, choisi: choisi ?? '', juste: juste == null ? null : juste === 1 });
  const lire = db.prepare(`${LIRE} WHERE q.id = ?`);

  app.get('/api/quiz', (req, res) => res.json(db.prepare(`${LIRE} ORDER BY q.ordre, q.id`).all().map(versApi)));

  // Le premier choix est le bon, l'écran les mélange. Sans choix, la question est ouverte.
  // Avec un groupe, c'est une carte de révision : question au recto, explication au verso, sans choix.
  // Avec une vidéo, l'action va de `debut` à `arret`, la suite l'explique.
  // Relançable : la question garde ses réponses.
  app.post('/api/quiz', (req, res) => {
    const [theme, question, explication, source, groupe] = ['theme', 'question', 'explication', 'source', 'groupe'].map((cle) => texteDe(req.body?.[cle]));
    const choix = Array.isArray(req.body?.choix) ? req.body.choix.map(texteDe) : [];
    const [video, debut, arret] = [texteDe(req.body?.video), Number(req.body?.debut) || 0, Number(req.body?.arret) || 0];
    if (video && !(NUMERO_YOUTUBE.test(video) && debut >= 0 && arret > debut && choix.length > 1)) return res.status(400).json({ erreur: 'vidéo illisible' });
    const complete = theme && question && explication && source && choix.every(Boolean) && choix.length !== 1;
    if (!complete || (groupe && choix.length > 0) || choix.length > CHOIX_MAX || new Set(choix).size !== choix.length || [question, explication, ...choix].some((t) => t.length > TEXTE_MAX)) {
      return res.status(400).json({ erreur: 'question incomplète' });
    }
    const { id } = db.prepare(`INSERT INTO questions (theme, question, choix, explication, source, ordre, video, debut, arret, formation, groupe) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (question) DO UPDATE SET theme = excluded.theme, choix = excluded.choix, explication = excluded.explication,
        source = excluded.source, ordre = excluded.ordre, video = excluded.video, debut = excluded.debut, arret = excluded.arret, formation = excluded.formation,
        groupe = excluded.groupe
      RETURNING id`).get(theme, question, JSON.stringify(choix), explication, source, Number(req.body.ordre) || 0, video, debut, arret, req.body.formation === true ? 1 : 0, groupe);
    res.status(201).json(versApi(lire.get(id)));
  });

  app.post('/api/quiz/:id/reponses', (req, res) => {
    const id = Number(req.params.id);
    if (!lire.get(id)) return res.status(404).json({ erreur: 'question introuvable' });
    if (typeof req.body?.juste !== 'boolean') return res.status(400).json({ erreur: 'réponse illisible' });
    db.prepare('INSERT INTO reponses_quiz (question_id, juste, choisi, le) VALUES (?, ?, ?, ?)').run(id, req.body.juste ? 1 : 0, texteDe(req.body.choisi).slice(0, TEXTE_MAX), horodatage());
    res.status(201).json(versApi(lire.get(id)));
  });
}
