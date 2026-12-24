// Connexion, compte unique, démonstration isolée, accueil et échéances.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { ouvrirBase } from '../src/base.js';
import { proteger } from '../src/acces.js';
import { creerApp } from '../src/app.js';
import { aujourdhui } from '../src/dates.js';
import { creerDemo } from '../src/demo.js';

const MOT_DE_PASSE = 'sifflet-en-bouche';
const db = ouvrirBase(':memory:');
let serveur;
let url;
let jeton;

before(async () => {
  serveur = proteger(creerApp(db), db, { creerDemo, jetonInterne: 'interne' }).listen(0);
  await new Promise((ok) => { serveur.once('listening', ok); });
  url = `http://localhost:${serveur.address().port}/api`;
});
after(() => serveur.close());

async function appel(method, chemin, { corps, porteur, cookie, entetes } = {}) {
  const headers = { 'Content-Type': 'application/json', ...(porteur && { Authorization: `Bearer ${porteur}` }), ...(cookie && { Cookie: cookie }), ...entetes };
  const r = await fetch(url + chemin, { method, headers, body: corps && JSON.stringify(corps) });
  return { status: r.status, cookie: r.headers.get('set-cookie'), corps: await r.json().catch(() => null) };
}

test('premier lancement : rien n\'est lisible avant d\'avoir créé le compte', async () => {
  assert.deepEqual((await appel('GET', '/compte')).corps, { installe: false, connecte: false, demo: false, nom: null });
  for (const chemin of ['/matchs', '/fiches', '/quiz', '/montre', '/accueil', '/matchs/', '/inconnue']) assert.equal((await appel('GET', chemin)).status, 401, chemin);
  assert.equal((await fetch(`${url.replace('/api', '/API')}/matchs`)).status, 401);
  assert.equal((await appel('POST', '/connexion', { corps: { motDePasse: '' } })).status, 401);
  assert.equal((await appel('POST', '/compte', { corps: { nom: 'Zak', motDePasse: 'court' } })).status, 400);
  assert.equal((await appel('POST', '/compte', { corps: { nom: ' ', motDePasse: MOT_DE_PASSE } })).status, 400);
});

test('compte créé une seule fois, mot de passe jamais gardé en clair', async () => {
  const r = await appel('POST', '/compte', { corps: { nom: 'Zak', motDePasse: MOT_DE_PASSE }, entetes: { 'X-Forwarded-Proto': 'https' } });
  assert.equal(r.status, 201);
  assert.match(r.cookie, /HttpOnly; SameSite=Strict; Secure/);
  jeton = r.corps.jeton;
  assert.equal((await appel('POST', '/compte', { corps: { nom: 'Autre', motDePasse: MOT_DE_PASSE } })).status, 409);
  const base = JSON.stringify([db.prepare('SELECT * FROM compte').all(), db.prepare('SELECT * FROM sessions').all()]);
  assert.ok(!base.includes(MOT_DE_PASSE) && !base.includes(jeton));
});

test('accès par jeton ou par cookie, plus rien après la déconnexion', async () => {
  assert.equal((await appel('GET', '/matchs', { porteur: jeton })).status, 200);
  assert.equal((await appel('GET', '/matchs', { cookie: `autre=1; tempo=${jeton}` })).status, 200);
  assert.equal((await appel('GET', '/matchs', { porteur: 'interne' })).status, 200);
  assert.equal((await appel('GET', '/matchs', { porteur: 'faux' })).status, 401);
  const { corps } = await appel('POST', '/connexion', { corps: { motDePasse: MOT_DE_PASSE } });
  assert.deepEqual((await appel('GET', '/compte', { porteur: corps.jeton })).corps, { installe: true, connecte: true, demo: false, nom: 'Zak' });
  assert.equal((await appel('DELETE', '/connexion', { porteur: corps.jeton })).status, 204);
  assert.equal((await appel('GET', '/matchs', { porteur: corps.jeton })).status, 401);
  assert.equal((await appel('GET', '/matchs', { porteur: jeton })).status, 200);
});

test('la montre garde ses deux adresses, et elles seules', async () => {
  assert.equal((await appel('GET', '/montre/matchs')).status, 200);
  assert.equal((await appel('POST', '/montre/comptes-rendus', { corps: {} })).status, 400);
  assert.equal((await appel('POST', '/montre/matchs')).status, 401);
});

test('démonstration : données inventées, sans toucher à la base de l\'arbitre', async () => {
  const { corps, cookie } = await appel('POST', '/connexion', { corps: { demo: true } });
  assert.match(cookie, /^tempo=demo/);
  const porteur = corps.jeton;
  assert.deepEqual((await appel('GET', '/compte', { porteur })).corps, { installe: true, connecte: true, demo: true, nom: null });
  const matchs = (await appel('GET', '/matchs', { porteur })).corps;
  assert.deepEqual([matchs.length, matchs.filter((m) => m.aVenir).length], [5, 2]);
  const accueil = (await appel('GET', '/accueil', { porteur })).corps;
  assert.deepEqual([accueil.nom, accueil.match.nom_dom, accueil.echeances.length, accueil.fiche.total], ['Alex', 'FC Rivemont', 3, 4]);
  const joue = matchs.find((m) => m.termine);
  const physique = (await appel('GET', `/matchs/${joue.id}/physique`, { porteur })).corps;
  assert.ok(physique.periodes.length === 2);
  assert.equal((await appel('GET', '/progres', { porteur })).corps.priorites.length, 3);
  await appel('DELETE', `/matchs/${joue.id}`, { porteur });
  assert.equal((await appel('GET', '/matchs', { porteur })).corps.length, 4);
  assert.equal((await appel('GET', '/matchs', { porteur: jeton })).corps.length, 0);
});

test('accueil : fiche qui tourne, échéances triées, passées cachées', async () => {
  const mien = (methode, chemin, corps) => appel(methode, chemin, { porteur: jeton, corps });
  assert.deepEqual((await mien('GET', '/accueil')).corps, { nom: 'Zak', match: null, fiche: null, echeances: [] });
  for (const titre of ['Un', 'Deux', 'Trois']) await mien('POST', '/fiches', { rubrique: 'conseil', groupe: 'Fiche', titre, texte: 'x', ordre: titre.length });
  const numeros = await Promise.all([1, 3, 4, 0].map(async (n) => (await mien('GET', `/accueil?fiche=${n}`)).corps.fiche.numero));
  assert.deepEqual(numeros, [1, 3, 1, 3]);
  await mien('POST', '/echeances', { date: '2099-04-30', titre: 'Liste' });
  await mien('POST', '/echeances', { date: '2020-01-01', titre: 'Passée' });
  const liste = (await mien('POST', '/echeances', { date: aujourdhui(), titre: 'Test' })).corps;
  assert.deepEqual(liste.map((e) => e.titre), ['Test', 'Liste']);
  assert.equal((await mien('PUT', `/echeances/${liste[0].id}`, { date: '2099-05-01', titre: 'Test' })).corps[1].titre, 'Test');
  assert.equal((await mien('DELETE', `/echeances/${liste[0].id}`)).corps.length, 1);
  assert.equal((await mien('PUT', '/echeances/999', { date: '2099-05-01', titre: 'x' })).status, 404);
  for (const corps of [{ date: '2027-02-30', titre: 'x' }, { date: '30/04/2027', titre: 'x' }, { date: '2027-04-30', titre: ' ' }]) assert.equal((await mien('POST', '/echeances', corps)).status, 400);
});

test('accueil : une autre fiche toutes les dix minutes', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2027, 0, 9, 14, 9, 59) });
  const numero = async () => (await appel('GET', '/accueil', { porteur: jeton })).corps.fiche.numero;
  const premiere = await numero();
  t.mock.timers.tick(1_000);
  const deuxieme = await numero();
  t.mock.timers.tick(599_000);
  assert.equal(await numero(), deuxieme);
  assert.equal(deuxieme, (premiere % 3) + 1);
});

test('connecteur Claude : jeton envoyé, refus expliqué', async () => {
  const demander = (TEMPO_JETON) => new Promise((ok) => {
    const p = spawn(process.execPath, [new URL('../../mcp/index.js', import.meta.url).pathname], { env: { ...process.env, HOME: '/nulle-part', TEMPO_ADRESSE: url.replace('/api', ''), TEMPO_JETON } });
    p.stdout.once('data', (d) => { p.kill(); ok(JSON.parse(d).result); });
    p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'saison', arguments: {} } })}\n`);
  });
  assert.ok(!(await demander('interne')).isError);
  const refus = await demander('');
  assert.ok(refus.isError);
  assert.match(refus.content[0].text, /connexion/);
});

test('cinq mots de passe faux : il faut attendre, même avec le bon, et deux fois plus à chaque série', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const rater = async () => {
    for (let i = 0; i < 5; i += 1) assert.equal((await appel('POST', '/connexion', { corps: { motDePasse: 'non' } })).status, 401);
  };
  const attente = async () => (await appel('POST', '/connexion', { corps: { motDePasse: MOT_DE_PASSE } })).corps.erreur;
  await rater();
  assert.equal(await attente(), 'trop d\'essais, attendez 1 min');
  t.mock.timers.tick(61_000);
  await rater();
  assert.equal(await attente(), 'trop d\'essais, attendez 2 min');
  assert.equal((await appel('POST', '/connexion', { corps: { motDePasse: MOT_DE_PASSE } })).status, 429);
  assert.equal((await appel('GET', '/matchs', { porteur: jeton })).status, 200);
});
