// Tests des débriefs et des conseils par thème.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';

let serveur;
let url;

before(async () => {
  const app = creerApp(ouvrirBase(':memory:'));
  await new Promise((ok) => { serveur = app.listen(0, ok); });
  url = `http://localhost:${serveur.address().port}`;
});

after(() => serveur.close());

async function api(methode, chemin, corps) {
  const r = await fetch(url + chemin, {
    method: methode, headers: { 'Content-Type': 'application/json' }, body: corps && JSON.stringify(corps),
  });
  const texte = await r.text();
  return { status: r.status, corps: texte && r.headers.get('content-type')?.includes('json') ? JSON.parse(texte) : texte };
}

async function nouveauMatch() {
  const r = await api('POST', '/api/matchs', { date: '2026-11-28T15:00', equipe_dom: 'PE2', equipe_ext: 'MED' });
  return r.corps.id;
}

test('débrief : enregistré par thème, visible dans le match, la liste et l\'ensemble', async () => {
  const id = await nouveauMatch();
  const r = await api('PUT', `/api/matchs/${id}/debrief/placement`, { evaluation: 1, constat: ' Trop dans l\'axe. ', a_travailler: 'Coin de surface' });
  assert.equal(r.status, 200);
  await api('PUT', `/api/matchs/${id}/debrief/placement`, { evaluation: 2, constat: 'Mieux en 2e.' });

  const match = await api('GET', `/api/matchs/${id}`);
  assert.deepEqual(match.corps.debriefs, [{ theme: 'placement', evaluation: 2, constat: 'Mieux en 2e.', a_travailler: '' }]);
  assert.equal((await api('GET', '/api/matchs')).corps.find((m) => m.id === id).debriefe, true);
  assert.ok((await api('GET', '/api/debriefs')).corps.debriefs.some((d) => d.match_id === id));
});

test('débrief vidé : effacé, le match redevient à débriefer', async () => {
  const id = await nouveauMatch();
  await api('PUT', `/api/matchs/${id}/debrief/physique`, { evaluation: 3 });
  await api('PUT', `/api/matchs/${id}/debrief/physique`, { evaluation: null, constat: '  ' });
  assert.equal((await api('GET', '/api/matchs')).corps.find((m) => m.id === id).debriefe, false);
});

test('débrief refusé : thème, évaluation ou match inconnus', async () => {
  const id = await nouveauMatch();
  assert.equal((await api('PUT', `/api/matchs/${id}/debrief/meteo`, { constat: 'x' })).status, 404);
  assert.equal((await api('PUT', `/api/matchs/${id}/debrief/physique`, { evaluation: 4 })).status, 400);
  assert.equal((await api('PUT', '/api/matchs/9999/debrief/physique', { constat: 'x' })).status, 404);
});

test('suppression d\'un match : son débrief part avec lui', async () => {
  const id = await nouveauMatch();
  await api('PUT', `/api/matchs/${id}/debrief/lecture`, { constat: 'x' });
  await api('DELETE', `/api/matchs/${id}`);
  assert.ok((await api('GET', '/api/debriefs')).corps.debriefs.every((d) => d.match_id !== id));
});

test('conseils : ajout, exercice coché, modification, suppression', async () => {
  const c = await api('POST', '/api/conseils', { theme: 'physique', type: 'exercice', texte: 'Échauffement complet' });
  assert.equal(c.status, 201);
  assert.equal(c.corps.fait, false);
  const coche = await api('PUT', `/api/conseils/${c.corps.id}`, { fait: true });
  assert.equal(coche.corps.fait, true);
  assert.equal(coche.corps.texte, 'Échauffement complet');
  assert.equal((await api('PUT', `/api/conseils/${c.corps.id}`, { texte: '' })).status, 400);
  assert.equal((await api('POST', '/api/conseils', { theme: 'physique', type: 'autre', texte: 'x' })).status, 400);
  assert.equal((await api('DELETE', `/api/conseils/${c.corps.id}`)).status, 204);
  assert.equal((await api('PUT', `/api/conseils/${c.corps.id}`, { fait: true })).status, 404);
});

test('export : le débrief est repris par thème', async () => {
  const id = await nouveauMatch();
  await api('POST', '/api/montre/comptes-rendus', { matchId: id, debut: 1795874400, equipes: ['PE2', 'MED'], periodes: [], journal: [] });
  await api('PUT', `/api/matchs/${id}/debrief/placement`, { evaluation: 1, constat: 'Trop dans l\'axe.', a_travailler: 'Coin de surface.' });
  const md = await api('GET', `/api/matchs/${id}/export`);
  assert.match(md.corps, /### Placement : à corriger/);
  assert.match(md.corps, /À travailler : Coin de surface\./);
});
