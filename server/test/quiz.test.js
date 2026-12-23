// Quiz : reprise des questions et réponses de l'arbitre.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';

let serveur;
let url;
before(async () => {
  serveur = creerApp(ouvrirBase(':memory:')).listen(0);
  await new Promise((ok) => { serveur.once('listening', ok); });
  url = `http://localhost:${serveur.address().port}/api/quiz`;
});
after(() => serveur.close());

const appel = async (method, chemin = '', corps) => {
  const r = await fetch(url + chemin, { method, headers: { 'Content-Type': 'application/json' }, body: corps && JSON.stringify(corps) });
  return { status: r.status, corps: await r.json().catch(() => null) };
};
const touche = { theme: 'Reprises', question: 'Touche directe dans le but adverse ?', choix: ['Coup de pied de but', 'But', 'Corner'], explication: 'On ne marque pas sur une touche.', source: 'Loi 15', ordre: 1 };

test('la dernière réponse suit la question, même après une nouvelle reprise', async () => {
  const { status, corps } = await appel('POST', '', touche);
  assert.deepEqual([status, corps.choix, corps.juste], [201, touche.choix, null]);
  await appel('POST', `/${corps.id}/reponses`, { juste: true });
  assert.equal((await appel('POST', `/${corps.id}/reponses`, { juste: false })).corps.juste, false);
  await appel('POST', '', { ...touche, explication: 'Corrigée' });
  const liste = (await appel('GET')).corps;
  assert.deepEqual(liste.map((q) => [q.explication, q.juste]), [['Corrigée', false]]);
});

test('question ouverte : sans choix', async () => {
  const { status, corps } = await appel('POST', '', { ...touche, question: 'Les quatre critères ?', choix: undefined });
  assert.deepEqual([status, corps.choix], [201, []]);
});

test('refus : un seul choix, choix en double, texte manquant, question ou réponse inconnue', async () => {
  for (const defaut of [{ choix: ['Oui'] }, { choix: ['Oui', 'Oui'] }, { choix: ['Oui', ' '] }, { source: '' }]) {
    assert.equal((await appel('POST', '', { ...touche, ...defaut })).status, 400);
  }
  assert.equal((await appel('POST', '/999/reponses', { juste: true })).status, 404);
  assert.equal((await appel('POST', '/1/reponses', { juste: 'oui' })).status, 400);
});
