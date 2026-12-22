// Onglet Progrès : ce qui ressort de la saison (tendances.js) et la matière du point de Qwen.
//
//   GET /api/progres    { observations, physique: [{ match, periodes }] }
import { aujourdhui } from './dates.js';
import { observer } from './tendances.js';

const A_TRAVAILLER = ['frein', 'recul'];
const PISTES_PAR_THEME = 4;
const CONSTATS_PAR_THEME = 2;

export function routesProgres(app, db, { compteRenduDe, physiqueDe }) {
  function saison() {
    const passes = db.prepare('SELECT * FROM matchs ORDER BY date').all()
      .map((m) => ({ ...m, compteRendu: compteRenduDe(m.id)?.contenu }))
      .filter((m) => m.compteRendu || m.date.slice(0, 10) < aujourdhui());
    const debriefs = db.prepare('SELECT * FROM debriefs').all();
    const conseils = db.prepare('SELECT * FROM conseils ORDER BY fait, id DESC').all();
    const suivis = passes.map((m) => ({ match: m.id, analyse: physiqueDe(m.id) })).filter((s) => s.analyse)
      .map(({ match, analyse: { total, parPeriode } }) => ({ match, total, parPeriode }));
    const journaux = passes.filter((m) => m.compteRendu).map((m) => ({ match: m.id, duree: m.duree, journal: m.compteRendu.journal }));
    return { matchs: passes, debriefs, conseils, suivis, journaux };
  }

  app.get('/api/progres', (req, res) => {
    const donnees = saison();
    res.json({
      observations: observer(donnees),
      physique: donnees.suivis.map(({ match, parPeriode }) => ({ match, periodes: parPeriode })),
    });
  });

  // Pour Qwen : les observations, puis, pour chaque thème à travailler, les derniers constats
  // et les conseils que l'arbitre a lui-même notés.
  return function matiereDuBilan() {
    const { matchs, debriefs, conseils, ...reste } = saison();
    const observations = observer({ matchs, debriefs, conseils, ...reste });
    const themes = [...new Set(observations.filter((o) => A_TRAVAILLER.includes(o.sens)).map((o) => o.theme))];
    const constats = themes.flatMap((theme) => matchs.toReversed()
      .map((m) => debriefs.find((d) => d.match_id === m.id && d.theme === theme && d.constat)?.constat)
      .filter(Boolean).slice(0, CONSTATS_PAR_THEME)
      .map((constat) => ({ theme, constat })));
    const pistes = themes.flatMap((theme) => conseils
      .filter((c) => c.theme === theme && c.type !== 'constat' && !c.fait)
      .sort((a, b) => (a.type === 'exercice' ? 0 : 1) - (b.type === 'exercice' ? 0 : 1))
      .slice(0, PISTES_PAR_THEME));
    return { observations, constats, pistes: pistes.map(({ theme, texte }) => ({ theme, texte })) };
  };
}
