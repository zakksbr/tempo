// Grille, conseils, anciens constats, et ce qui est gardé en mémoire.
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
  const r = await api('POST', '/api/matchs', { date: '2026-11-28T15:00', equipe_dom: 'DUN', equipe_ext: 'VAL' });
  return r.corps.id;
}

const debriefDe = async (id) => (await api('GET', '/api/matchs')).corps.find((m) => m.id === id).debrief;

test('ancien constat : enregistré par thème, visible dans le match et l\'ensemble, effacé s\'il est vide', async () => {
  const id = await nouveauMatch();
  const r = await api('PUT', `/api/matchs/${id}/debrief/placement`, { constat: ' Trop dans l\'axe. ', a_travailler: 'Coin de surface' });
  assert.equal(r.status, 200);
  await api('PUT', `/api/matchs/${id}/debrief/placement`, { constat: 'Mieux en 2e.' });
  assert.deepEqual((await api('GET', `/api/matchs/${id}`)).corps.debriefs, [{ theme: 'placement', constat: 'Mieux en 2e.', a_travailler: '' }]);
  assert.ok((await api('GET', '/api/debriefs')).corps.debriefs.some((d) => d.match_id === id));
  await api('PUT', `/api/matchs/${id}/debrief/placement`, { constat: '  ' });
  assert.deepEqual((await api('GET', `/api/matchs/${id}`)).corps.debriefs, []);
});

test('état du débrief : à faire, à valider, fait, et rien pour un match à venir ou à la touche', async () => {
  const id = await nouveauMatch();
  assert.equal(await debriefDe(id), 'a_faire');
  await api('PUT', `/api/matchs/${id}/notes/fautes`, { niveau: 2, auteur: 'propose' });
  assert.equal(await debriefDe(id), 'a_valider');
  await api('POST', `/api/matchs/${id}/valider`);
  assert.equal(await debriefDe(id), 'fait');
  const aVenir = await api('POST', '/api/matchs', { date: '2099-01-01T15:00', equipe_dom: 'A', equipe_ext: 'B' });
  assert.equal(await debriefDe(aVenir.corps.id), null);
  const touche = await api('POST', '/api/matchs', { date: '2026-01-01T15:00', equipe_dom: 'A', equipe_ext: 'B', role: 1 });
  assert.equal(await debriefDe(touche.corps.id), null);
});

test('débrief refusé : thème ou match inconnus', async () => {
  const id = await nouveauMatch();
  assert.equal((await api('PUT', `/api/matchs/${id}/debrief/meteo`, { constat: 'x' })).status, 404);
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
  await api('POST', '/api/montre/comptes-rendus', { matchId: id, debut: 1795874400, equipes: ['DUN', 'VAL'], periodes: [], journal: [] });
  await api('PUT', `/api/matchs/${id}/debrief/placement`, { constat: 'Trop dans l\'axe.', a_travailler: 'Coin de surface.' });
  await api('PUT', `/api/matchs/${id}/notes/diagonale`, { niveau: 2, auteur: 'propose', raison: 'Trop axial.' });
  await api('PUT', `/api/matchs/${id}/notes/sifflet`, { niveau: 4 });
  const md = await api('GET', `/api/matchs/${id}/export`);
  assert.match(md.corps, /### Placement\n/);
  assert.match(md.corps, /À travailler : Coin de surface\./);
  assert.match(md.corps, /### Potentiel physique au service du jeu\n\n- Diagonale et anticipation : PA \(à confirmer\)\. Trop axial\./);
  assert.match(md.corps, /- Coup de sifflet net : PF\n/);
});

test('grille : note enregistrée, corrigée, effacée', async () => {
  const id = await nouveauMatch();
  const noter = (critere, note) => api('PUT', `/api/matchs/${id}/notes/${critere}`, note);
  assert.deepEqual((await noter('diagonale', { niveau: 2, raison: ' Trop axial. ' })).corps, { critere: 'diagonale', niveau: 2, auteur: 'arbitre', raison: 'Trop axial.' });
  await noter('diagonale', { niveau: 3 });
  assert.deepEqual((await api('GET', `/api/matchs/${id}`)).corps.notes, [{ critere: 'diagonale', niveau: 3, auteur: 'arbitre', raison: '' }]);
  assert.ok((await api('GET', '/api/debriefs')).corps.notes.some((n) => n.match_id === id));
  assert.equal((await noter('diagonale', { niveau: null })).corps, null);
  assert.deepEqual((await api('GET', `/api/matchs/${id}`)).corps.notes, []);
  assert.equal((await noter('diagonale', { niveau: 5 })).status, 400);
  assert.equal((await noter('diagonale', { niveau: 2, auteur: 'voisin' })).status, 400);
  assert.equal((await noter('meteo', { niveau: 2 })).status, 404);
  assert.equal((await api('PUT', '/api/matchs/9999/notes/diagonale', { niveau: 2 })).status, 404);
});

test('grille : une note proposée se confirme et ne remplace jamais une note plus sûre', async () => {
  const id = await nouveauMatch();
  const noter = (critere, note) => api('PUT', `/api/matchs/${id}/notes/${critere}`, note);
  await noter('fautes', { niveau: 2, auteur: 'propose' });
  await noter('courage', { niveau: 1, auteur: 'observateur' });
  const { corps } = await api('POST', `/api/matchs/${id}/valider`);
  assert.deepEqual(corps.notes.map((n) => [n.critere, n.auteur]).sort(), [['courage', 'observateur'], ['fautes', 'arbitre']]);
  assert.equal((await noter('fautes', { niveau: 4, auteur: 'propose' })).status, 409);
  assert.equal((await noter('courage', { niveau: 4 })).status, 409);
  assert.equal((await noter('courage', { niveau: null })).status, 409);
});

test('notes à chaud ajoutées par le connecteur : à la suite, sans dépasser la place', async () => {
  const id = await nouveauMatch();
  const ajouter = (bilan) => api('POST', `/api/matchs/${id}/ajouts`, { bilan });
  await ajouter('Match calme.');
  assert.deepEqual((await ajouter(' Froid. ')).corps, { bilan: 'Match calme.\nFroid.' });
  assert.deepEqual((await ajouter('Froid.')).corps, { bilan: 'Match calme.\nFroid.' }); // renvoyé : pas de doublon
  assert.equal((await ajouter('x'.repeat(4995))).status, 400);
  assert.equal((await ajouter('')).status, 400);
  assert.equal((await api('POST', '/api/matchs/9999/ajouts', { bilan: 'x' })).status, 404);
});

test('conclusions et exemples : gardés, relus, oubliés', async () => {
  const [e] = (await api('POST', '/api/enseignements', { texte: 'Perd ses moyens face aux dirigeants', theme: 'parole' })).corps;
  assert.equal(e.theme, 'parole');
  assert.equal((await api('POST', '/api/enseignements', { texte: 'x'.repeat(401) })).status, 400);
  assert.equal((await api('POST', '/api/enseignements', { texte: 'x', theme: 'meteo' })).status, 400);
  assert.deepEqual((await api('DELETE', `/api/enseignements/${e.id}`)).corps, []);
  assert.equal((await api('POST', '/api/exemples', { note: 'tjrs ds l\'axe', theme: 'placement', constat: 'Trop axial.' })).status, 201);
  assert.equal((await api('POST', '/api/exemples', { note: 'x', theme: 'placement' })).status, 400);
});
