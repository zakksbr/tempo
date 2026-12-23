// Fiches de l'arbitre et checklist d'avant-match.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';

let serveur;
let url;
before(async () => {
  serveur = creerApp(ouvrirBase(':memory:')).listen(0);
  await new Promise((ok) => { serveur.once('listening', ok); });
  url = `http://localhost:${serveur.address().port}/api`;
});
after(() => serveur.close());

const appel = async (method, chemin, corps) => {
  const r = await fetch(url + chemin, { method, headers: { 'Content-Type': 'application/json' }, body: corps && JSON.stringify(corps) });
  return { status: r.status, corps: await r.json().catch(() => null) };
};
const corner = { rubrique: 'placement', groupe: 'Reprises', titre: 'Corner', texte: '- Angle opposé', schema: '<svg xmlns="http://www.w3.org/2000/svg"/>', ordre: 2 };

test('reprise relançable : le schéma suit, un texte corrigé par l\'arbitre reste', async () => {
  const { status, corps } = await appel('POST', '/fiches', corner);
  assert.deepEqual([status, corps.avecSchema, corps.schema, corps.corrigeLe], [201, true, undefined, null]);
  await appel('POST', '/fiches', { ...corner, texte: '- Nouveau' });
  await appel('POST', '/fiches', { rubrique: 'loi', groupe: 'Fautes', titre: 'La main', texte: 'Bras décollé.', ordre: 1 });
  const liste = (await appel('GET', '/fiches')).corps;
  assert.deepEqual(liste.map((f) => [f.titre, f.texte]), [['La main', 'Bras décollé.'], ['Corner', '- Nouveau']]);
  await appel('PUT', `/fiches/${corps.id}`, { texte: 'À moi' });
  assert.equal((await appel('POST', '/fiches', corner)).corps.texte, 'À moi');
});

test('schéma servi comme une image, sans script', async () => {
  const [{ id: loi }, { id: avec }] = (await appel('GET', '/fiches')).corps;
  const r = await fetch(`${url}/fiches/${avec}/schema`);
  assert.match(r.headers.get('content-type'), /svg/);
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'/);
  assert.equal((await appel('GET', `/fiches/${loi}/schema`)).status, 404);
});

test('refus : rubrique inconnue, texte vide, fiche absente', async () => {
  assert.equal((await appel('POST', '/fiches', { ...corner, rubrique: 'meteo' })).status, 400);
  assert.equal((await appel('POST', '/fiches', { ...corner, texte: ' ' })).status, 400);
  assert.equal((await appel('PUT', '/fiches/999', { texte: 'x' })).status, 404);
  assert.equal((await appel('PUT', '/fiches/1', { texte: ' ' })).status, 400);
});

test('checklist : cochée pour un match, vide pour le suivant', async () => {
  const [un, deux] = await Promise.all([1, 2].map(async (j) => (await appel('POST', '/matchs', { date: `2027-01-0${j}T15:00`, equipe_dom: 'A', equipe_ext: 'B' })).corps.id));
  const cocher = (fait) => appel('PUT', `/matchs/${un}/preparation`, { etape: 'Filets vérifiés', fait });
  await cocher(true);
  assert.deepEqual((await cocher(true)).corps, ['Filets vérifiés']);
  assert.deepEqual((await appel('GET', `/matchs/${deux}/preparation`)).corps, []);
  assert.deepEqual((await cocher(false)).corps, []);
  assert.equal((await appel('PUT', '/matchs/999/preparation', { etape: 'x', fait: true })).status, 404);
  assert.equal((await appel('PUT', `/matchs/${un}/preparation`, { fait: true })).status, 400);
});
