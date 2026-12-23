// Onglet Progrès : ce qui ressort de la saison (tendances.js) et la matière du point de Qwen.
//
//   GET /api/progres    { priorites }
import { aujourdhui } from './dates.js';
import { observer, prioriser } from './tendances.js';

const A_TRAVAILLER = ['frein', 'recul'];
const THEMES_DU_BILAN = 4;
const PISTES_PAR_THEME = 4;
const ENSEIGNEMENTS_DU_BILAN = 6;
const ECHANGES_DU_BILAN = 4;
const REPONSE_MAX = 500;
const CONSTATS_PAR_THEME = 2;

export function routesProgres(app, db, { compteRenduDe, physiqueDe, enseignements }) {
  function saison() {
    const passes = db.prepare('SELECT * FROM matchs ORDER BY date').all()
      .map((m) => ({ ...m, compteRendu: compteRenduDe(m.id)?.contenu }))
      .filter((m) => m.compteRendu || m.date.slice(0, 10) < aujourdhui());
    const debriefs = db.prepare('SELECT * FROM debriefs').all();
    const notes = db.prepare('SELECT * FROM notes').all();
    const conseils = db.prepare('SELECT * FROM conseils ORDER BY fait, id DESC').all();
    const suivis = passes.map((m) => ({ match: m.id, analyse: physiqueDe(m.id) })).filter((s) => s.analyse)
      .map(({ match, analyse: { total, parPeriode } }) => ({ match, total, parPeriode }));
    const journaux = passes.filter((m) => m.compteRendu).map((m) => ({ match: m.id, duree: m.duree, journal: m.compteRendu.journal }));
    return { matchs: passes, debriefs, notes, conseils, suivis, journaux };
  }

  app.get('/api/progres', (req, res) => {
    res.json({ priorites: prioriser(saison()) });
  });

  // Pour Qwen : les observations, puis, pour chaque thème à travailler, les derniers constats,
  // les conseils que l'arbitre a lui-même notés et ce qu'il a retenu avec Claude.
  return function matiereDuBilan() {
    const donnees = saison();
    const { matchs, debriefs, conseils } = donnees;
    const observations = observer(donnees);
    const faibles = observations.filter((o) => A_TRAVAILLER.includes(o.sens)).map((o) => o.theme);
    const themes = [...new Set([...prioriser(donnees).map((p) => p.theme), ...faibles])].slice(0, THEMES_DU_BILAN);
    const constats = themes.flatMap((theme) => matchs.toReversed()
      .map((m) => debriefs.find((d) => d.match_id === m.id && d.theme === theme && d.constat)?.constat)
      .filter(Boolean).slice(0, CONSTATS_PAR_THEME)
      .map((constat) => ({ theme, constat })));
    const pistes = themes.flatMap((theme) => conseils
      .filter((c) => c.theme === theme && c.type !== 'constat' && !c.fait)
      .sort((a, b) => (a.type === 'exercice' ? 0 : 1) - (b.type === 'exercice' ? 0 : 1))
      .slice(0, PISTES_PAR_THEME));
    // les conclusions tirées avec Claude : celles des thèmes à travailler et les générales, les dernières d'abord
    const retenus = enseignements().filter((e) => e.theme === null || themes.includes(e.theme)).toReversed().slice(0, ENSEIGNEMENTS_DU_BILAN);
    // et ses derniers échanges avec Claude, raccourcis
    const echanges = db.prepare("SELECT question, reponse FROM echanges_claude WHERE etat = 'pret' ORDER BY id DESC LIMIT ?").all(ECHANGES_DU_BILAN)
      .map((e) => ({ question: e.question.slice(0, REPONSE_MAX), reponse: e.reponse.slice(0, REPONSE_MAX) }));
    const sansId = ({ theme, texte }) => ({ theme, texte });
    return { observations, constats, pistes: pistes.map(sansId), enseignements: retenus.map(sansId), echanges };
  };
}
