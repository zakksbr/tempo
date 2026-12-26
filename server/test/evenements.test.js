// Correction de la timeline depuis le dashboard.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { instantDe } from '../src/evenements.js';

const DEBUT = 1_790_000_000;
const PERIODES = [
  { type: 0, depart: 0, duree: 45, debut: DEBUT, fin: DEBUT + 47 * 60, arrets: 60, ta: 2 },
  { type: 1, depart: 45, duree: 45, debut: DEBUT + 62 * 60, fin: DEBUT + 110 * 60, arrets: 90, ta: 3 },
];

let serveur;
let url;

before(async () => {
  const app = creerApp(ouvrirBase(':memory:'));
  await new Promise((ok) => { serveur = app.listen(0, ok); });
  url = `http://localhost:${serveur.address().port}`;
});

after(() => serveur.close());

async function api(method, chemin, body) {
  const r = await fetch(url + chemin, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  return { status: r.status, corps: await r.json() };
}

let decalage = 0;
// Match reçu de la montre : but à la 10e, jaune à la 60e.
async function match() {
  decalage += 1;
  const { corps } = await api('POST', '/api/montre/comptes-rendus', {
    v: 1, debut: DEBUT + decalage, equipes: ['LYS', 'ROC'], periodes: PERIODES, sprints: [], tab: null,
    journal: [
      { type: 'but', eq: 0, num: 9, min: '10', ts: DEBUT + 590 },
      { type: 'carton', eq: 1, num: 4, c: 'J', motif: 'A2', min: '60', ts: DEBUT + 77 * 60 },
    ],
  });
  return `/api/matchs/${corps.id}`;
}

const evenements = (corps) => corps.compteRendu.timeline.filter((l) => l.type !== 'fin').map((l) => `${l.min} ${l.type} ${l.num}`);

test('minute -> instant dans la bonne période', () => {
  assert.equal(instantDe('10', PERIODES), DEBUT + 570);
  assert.equal(instantDe('46', PERIODES), PERIODES[1].debut + 30);
  assert.equal(instantDe('45+1', PERIODES), DEBUT + 45 * 60 + 30);
  assert.equal(instantDe('45+9', PERIODES), PERIODES[0].fin); // jamais après la fin de la période
  assert.equal(instantDe('30+2', PERIODES), null);
  assert.equal(instantDe('91', PERIODES), null);
});

test('but oublié ajouté sans numéro : à sa place, score suivi', async () => {
  const chemin = await match();
  const { status, corps } = await api('POST', `${chemin}/evenements`, { type: 'but', eq: 1, num: '', min: '45+1' });
  assert.equal(status, 200);
  assert.deepEqual(evenements(corps), ["10' but 9", "45+1' but null", "60' carton 4"]);
  assert.deepEqual(corps.score, [1, 1]);
  assert.equal(corps.compteRendu.corrige, true);
  assert.equal(corps.compteRendu.timeline.find((l) => l.type === 'fin').score, '1-1');
});

test('score final saisi : le but manquant ajouté, le score est de nouveau suivi', async () => {
  const chemin = await match();
  const { match: m } = (await api('GET', chemin)).corps;
  const avant = await api('PUT', chemin, { ...m, score_dom: 2, score_ext: 0 });
  assert.equal(avant.status, 200);
  assert.equal((await api('GET', chemin)).corps.compteRendu.timeline[0].score, undefined);
  const { corps } = await api('POST', `${chemin}/evenements`, { type: 'but', eq: 0, num: 7, min: '30' });
  assert.deepEqual(corps.compteRendu.timeline.filter((l) => l.type === 'but').map((l) => l.score), ['1-0', '2-0']);
});

test('correction : numéro et motif, puis minute', async () => {
  const chemin = await match();
  const carton = (await api('GET', chemin)).corps.compteRendu.timeline.find((l) => l.type === 'carton');
  const un = await api('PUT', `${chemin}/evenements/${carton.id}`, { eq: 1, num: 14, min: '60', c: 'R', motif: 'E4' });
  assert.deepEqual(evenements(un.corps), ["10' but 9", "60' carton 14"]);
  assert.equal(un.corps.compteRendu.timeline.find((l) => l.type === 'carton').motif, 'E4');
  const deux = await api('PUT', `${chemin}/evenements/${carton.id}`, { eq: 1, num: 14, min: '5', c: 'B' });
  assert.deepEqual(evenements(deux.corps), ["5' carton 14", "10' but 9"]);
});

test('suppression, puis retour à la timeline de la montre', async () => {
  const chemin = await match();
  const un = await api('DELETE', `${chemin}/evenements/1`);
  assert.deepEqual(evenements(un.corps), ["60' carton 4"]);
  assert.deepEqual(un.corps.score, [0, 0]);
  assert.equal((await api('DELETE', `${chemin}/evenements/1`)).status, 404);
  const deux = await api('DELETE', `${chemin}/evenements`);
  assert.deepEqual(evenements(deux.corps), ["10' but 9", "60' carton 4"]);
  assert.equal(deux.corps.compteRendu.corrige, false);
});

test('saisies refusées', async () => {
  const chemin = await match();
  const refuse = async (corps, motif) => {
    const r = await api('POST', `${chemin}/evenements`, { type: 'but', eq: 0, num: 9, min: '12', ...corps });
    assert.equal(r.status, 400);
    assert.match(r.corps.erreur, motif);
  };
  await refuse({ eq: null }, /équipe/);
  await refuse({ min: '' }, /minute/);
  await refuse({ min: '30+2' }, /temps additionnel/);
  await refuse({ num: 120 }, /numéro/);
  await refuse({ type: 'tab' }, /type/);
  await refuse({ type: 'carton', c: 'J', motif: 'E4' }, /motif/);
  assert.equal((await api('POST', '/api/matchs/9999/evenements', {})).status, 404);
});
