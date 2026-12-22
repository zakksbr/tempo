// Tendances de la saison, bilan de Qwen, reprise d'une base plus ancienne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { demandeBilan, lireBilan } from '../src/consignes.js';
import { observer, prioriser } from '../src/tendances.js';

const saison = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));
const evaluer = (theme, valeurs) => valeurs.map((evaluation, i) => ({ match_id: i + 1, theme, evaluation, constat: '' }));
const VIDE = { debriefs: [], conseils: [], suivis: [], journaux: [] };
const themes = (theme, valeurs) => observer({ ...VIDE, matchs: saison(valeurs.length), debriefs: evaluer(theme, valeurs) })
  .find((o) => o.cle === `theme-${theme}`);

test('thèmes : progrès, recul, frein, acquis, ou rien à dire', () => {
  assert.equal(themes('discipline', [1, 1, 1, 2, 2, 3]).sens, 'progres');
  assert.equal(themes('parole', [2, 3, 3, 2, 1, 2]).sens, 'recul');
  const frein = themes('placement', [1, 1, 1, 2, 1, 1]);
  assert.equal(frein.sens, 'frein');
  assert.equal(frein.texte, '« À corriger » sur 2 des 3 derniers matchs évalués, 5 fois sur 6 depuis le début.');
  assert.deepEqual(frein.matchs, [1, 2, 3, 5, 6]);
  assert.equal(themes('sifflet', [2, 3, 3]).sens, 'acquis');
  assert.equal(themes('sifflet', [2, 2, 2]), undefined);
  assert.equal(themes('sifflet', [1, 1]), undefined); // trop peu de matchs
});

test('physique : baisse chiffrée à partir de deux matchs suivis', () => {
  const suivi = (match, un, deux) => ({
    match, total: { couloirCentral: 50 },
    parPeriode: [{ hauteIntensite: un, fcMoyenne: 160 }, { hauteIntensite: deux, fcMoyenne: 150 }],
  });
  const obs = (suivis) => observer({ ...VIDE, matchs: saison(3), debriefs: evaluer('parole', [3, 3, 3]), suivis });
  assert.ok(!obs([suivi(1, 400, 100)]).some((o) => o.cle === 'physique-baisse'));
  const baisse = obs([suivi(1, 400, 100), suivi(2, 200, 100)]).find((o) => o.cle === 'physique-baisse');
  assert.match(baisse.texte, /^67 % de course en moins .* sur 2 matchs avec la montre : 400 puis 100 m, 200 puis 100 m\.$/);
  assert.ok(obs([suivi(1, 400, 100), suivi(2, 200, 100), suivi(3, 0, 0)]).find((o) => o.cle === 'physique-baisse').texte.includes('0 puis 0 m')); // match sans course rapide
  assert.ok(!obs([suivi(1, 200, 190), suivi(2, 200, 200)]).some((o) => o.cle === 'physique-baisse'));
});

test('cartons : moyenne, moment et motif', () => {
  const journaux = saison(5).map(({ id }) => ({
    match: id, duree: 45,
    journal: [{ type: 'carton', c: 'J', motif: 'A2', min: '70' }, { type: 'carton', c: 'R', motif: null, min: '45+2' }, { type: 'but', min: '3' }],
  }));
  const obs = Object.fromEntries(observer({ ...VIDE, matchs: saison(5), journaux }).map((o) => [o.cle, o.texte]));
  assert.equal(obs.cartons, '2 par match en moyenne sur 5 matchs : 5 jaunes, 5 rouges, 0 blanc.');
  assert.equal(obs['cartons-moment'], undefined); // la moitié seulement
  assert.match(obs['cartons-motif'], /désapprobation.*5 fois sur 5/);
});

test('priorités : trois thèmes au plus, les plus faibles d\'abord, avec les exercices pas encore intégrés', () => {
  const debriefs = [
    ...evaluer('parole', [3, 1, 2, 2]), ...evaluer('placement', [1, 1, 1, 2]), ...evaluer('lecture', [1, 1, 1, 1]),
    ...evaluer('physique', [2, 1, 2, 1]), ...evaluer('sifflet', [1, 3, 3, 3]), ...evaluer('discipline', [1, 1]),
  ];
  const suivis = [1, 2].map((match) => ({ match, total: {}, parPeriode: [{ hauteIntensite: 200 }, { hauteIntensite: 50 }] }));
  const conseils = [
    { id: 1, theme: 'lecture', type: 'exercice', texte: 'ancien', fait: 0 }, { id: 2, theme: 'lecture', type: 'exercice', texte: 'récent', fait: 0 },
    { id: 3, theme: 'lecture', type: 'exercice', texte: 'intégré', fait: 1 }, { id: 4, theme: 'lecture', type: 'conseil', texte: 'principe', fait: 0 },
  ];
  const p = prioriser({ matchs: saison(4), debriefs, conseils, suivis });
  assert.deepEqual(p.map((x) => x.theme), ['lecture', 'placement', 'physique']);
  assert.deepEqual(p[0].exercices.map((e) => e.texte), ['récent', 'ancien']);
  assert.deepEqual(p[2].raisons, ['À corriger dans 2 débriefs sur 4.', 'Après la pause, vous courez 75 % de moins à vive allure.']);
});

test('bilan : les priorités reprennent les pistes de l\'arbitre, les chiffres inventés sont signalés', () => {
  const demande = demandeBilan({
    observations: [{ titre: 'Placement', sens: 'frein', texte: '2 des 3 derniers matchs' }],
    constats: [{ theme: 'placement', constat: 'Trop dans l\'axe' }],
    pistes: [{ theme: 'placement', texte: 'Tenir la diagonale' }, { theme: 'lecture', texte: 'Regarder un match' }],
  });
  assert.match(demande.texte, /2\. Lecture du jeu : Regarder un match/);
  const lu = lireBilan(JSON.stringify({
    progres: 'Rien.', freins: 'Placement : 2 sur 3, 80 % du temps.',
    priorites: [{ piste: 1, pourquoi: 'Trop dans l\'axe.' }, { piste: 9, pourquoi: 'inventée' }, { piste: 1, pourquoi: 'doublon' }],
  }), demande);
  assert.deepEqual(lu.priorites, [{ theme: 'placement', texte: 'Tenir la diagonale', pourquoi: 'doublon' }]);
  assert.deepEqual(lu.aVerifier, ['80']);
});

test('API : progrès et bilan', async () => {
  const demandes = [];
  const redacteur = { modele: 'test', demander: async (d) => { demandes.push(d); return '{"progres":"Mieux.","freins":"","priorites":[]}'; } };
  const serveur = creerApp(ouvrirBase(':memory:'), { redacteur }).listen(0);
  const url = `http://localhost:${serveur.address().port}/api`;
  const poster = (chemin, corps, method = 'POST') => fetch(url + chemin, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps ?? {}) });
  assert.deepEqual(await (await fetch(`${url}/progres`)).json(), { priorites: [] });
  assert.equal((await poster('/bilans')).status, 400);
  for (const jour of ['01', '02', '03']) {
    const m = await (await poster('/matchs', { date: `2026-01-${jour}T15:00`, equipe_dom: 'A', equipe_ext: 'B' })).json();
    await poster(`/matchs/${m.id}/debrief/placement`, { evaluation: 1, constat: 'Dans l\'axe' }, 'PUT');
  }
  const { priorites } = await (await fetch(`${url}/progres`)).json();
  assert.deepEqual(priorites, [{ theme: 'placement', raisons: ['À corriger dans 3 débriefs sur 3.'], exercices: [] }]);
  await poster('/bilans');
  assert.equal((await poster('/bilans')).status, 202);
  await new Promise((ok) => { setTimeout(ok, 30); });
  const bilans = await (await fetch(`${url}/bilans`)).json();
  assert.equal(bilans.length, 1); // le nouveau remplace l'ancien
  assert.equal(bilans[0].resultat.progres, 'Mieux.');
  assert.match(demandes.at(-1).texte, /Placement \(à travailler\)/);
  serveur.close();
});

test('base de la version précédente : brouillons conservés, bilan possible', () => {
  const chemin = join(mkdtempSync(join(tmpdir(), 'tempo-')), 'tempo.db');
  const ancienne = new DatabaseSync(chemin);
  ancienne.exec(`CREATE TABLE matchs (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT);
    INSERT INTO matchs (date) VALUES ('2026-12-20');
    CREATE TABLE redactions (id INTEGER PRIMARY KEY AUTOINCREMENT, match_id INTEGER NOT NULL REFERENCES matchs(id) ON DELETE CASCADE,
      type TEXT NOT NULL, demande TEXT NOT NULL, etat TEXT NOT NULL DEFAULT 'attente', resultat TEXT NOT NULL DEFAULT 'null',
      erreur TEXT, cree_le TEXT NOT NULL, debut_le TEXT, fini_le TEXT);
    INSERT INTO redactions (match_id, type, demande, etat, cree_le) VALUES (1, 'rapport', '{}', 'pret', 'x');`);
  ancienne.close();
  for (let i = 0; i < 2; i += 1) { // la deuxième ouverture ne refait rien
    const db = ouvrirBase(chemin);
    assert.equal(db.prepare('SELECT match_id FROM redactions').get().match_id, 1);
    if (i === 1) db.exec("INSERT INTO redactions (match_id, type, demande, cree_le) VALUES (NULL, 'bilan', '{}', 'x')");
    db.close();
  }
});
