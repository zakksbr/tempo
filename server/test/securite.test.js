// Accès : ce qu'un visiteur du réseau, un navigateur ou un vieux jeton peuvent obtenir.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { proteger } from '../src/acces.js';
import { creerDemo } from '../src/demo.js';
import { FICHE, compteRendu, demarrer } from '../essai.js';

const CORRECT = 'carton-blanc-10-min';
let s;
let jeton;
const porteur = (j) => ({ Authorization: `Bearer ${j}` });

before(async () => {
  s = await demarrer({ enveloppe: (app, db) => proteger(app, db, { creerDemo }) });
  jeton = (await s.api('POST', '/compte', { nom: ' Alex ', motDePasse: CORRECT })).corps.jeton;
});
after(() => s.fermer());

test('sans connexion, toutes les adresses sont fermées, sauf celles de la montre et de la connexion', async () => {
  const chemins = [
    ['GET', '/matchs'], ['GET', '/matchs/1'], ['GET', '/matchs/1/export'], ['GET', '/matchs/1/physique'], ['POST', '/matchs'], ['DELETE', '/matchs/1'], ['GET', '/debriefs'], ['GET', '/progres'],
    ['GET', '/accueil'], ['GET', '/fiches'], ['GET', '/fiches/1/schema'], ['GET', '/quiz'], ['GET', '/claude'], ['GET', '/claude/saison'], ['GET', '/enseignements'], ['GET', '/montre'],
    ['GET', '/sauvegardes'], ['GET', '/sauvegardes/derniere'], ['POST', '/montre/matchs'], ['GET', '/montre/comptes-rendus'], ['GET', '/MATCHS'], ['GET', '//matchs'], ['GET', '/montre/matchs/../../matchs'], ['GET', '/inconnue'],
  ];
  for (const [methode, chemin] of chemins) assert.equal((await s.api(methode, chemin)).status, 401, `${methode} ${chemin}`);
  assert.equal((await s.api('GET', '/montre/matchs')).status, 200);
});

test('jetons faux, tronqués ou mal écrits : refusés', async () => {
  for (const faux of ['x', jeton.slice(0, -1), `${jeton}0`, jeton.toUpperCase(), "' OR 1=1 --"]) assert.equal((await s.api('GET', '/matchs', undefined, porteur(faux))).status, 401);
  for (const Authorization of ['Bearer', 'Bearer ', `Basic ${jeton}`, jeton]) assert.equal((await s.api('GET', '/matchs', undefined, { Authorization })).status, 401, Authorization);
  assert.equal((await s.api('GET', '/matchs', undefined, { Authorization: `bearer ${jeton}` })).status, 200);
  for (const Cookie of [`tempo=${jeton}`, `a=1; tempo=${jeton}; b=2`]) assert.equal((await s.api('GET', '/matchs', undefined, { Cookie })).status, 200, Cookie);
  for (const Cookie of [`xtempo=${jeton}`, 'tempo=', `tempo2=${jeton}`]) assert.equal((await s.api('GET', '/matchs', undefined, { Cookie })).status, 401, Cookie);
});

test('cookie : illisible par la page, limité au site, chiffré en HTTPS', async () => {
  const clair = (await s.brut('POST', '/api/connexion', { motDePasse: CORRECT })).headers.get('set-cookie');
  assert.match(clair, /HttpOnly; SameSite=Strict$/);
  const https = (await s.brut('POST', '/api/connexion', { motDePasse: CORRECT }, { 'X-Forwarded-Proto': 'https' })).headers.get('set-cookie');
  assert.match(https, /; Secure$/);
});

test('nom et mot de passe : limites, et jamais de deuxième compte', async (t) => {
  const neuf = await demarrer({ enveloppe: proteger });
  t.after(neuf.fermer);
  const creer = (corps) => neuf.api('POST', '/compte', corps).then((r) => r.status);
  for (const corps of [undefined, {}, { nom: 'Alex' }, { nom: ' ', motDePasse: CORRECT }, { nom: 'A'.repeat(41), motDePasse: CORRECT }, { nom: 'Alex', motDePasse: '123456789' },
    { nom: 'Alex', motDePasse: 'x'.repeat(201) }, { nom: 'Alex', motDePasse: ['1234567890'] }, { nom: 5, motDePasse: CORRECT }]) assert.equal(await creer(corps), 400, JSON.stringify(corps)?.slice(0, 60));
  const statuts = await Promise.all([1, 2, 3].map(() => creer({ nom: 'Alex', motDePasse: CORRECT })));
  assert.deepEqual(statuts.sort(), [201, 409, 409]);
});

test('mot de passe absent ou d\'un autre type : refusé sans erreur', async () => {
  for (const corps of [undefined, {}, { motDePasse: null }]) assert.equal((await s.api('POST', '/connexion', corps)).status, 401);
  assert.equal((await s.api('POST', '/connexion', { motDePasse: CORRECT })).status, 200);
});

test('réponses : le compte ne laisse rien voir du mot de passe, ni du nom avant la connexion', async () => {
  const sans = (await s.api('GET', '/compte')).corps;
  assert.deepEqual(sans, { installe: true, connecte: false, demo: false, nom: null });
  assert.deepEqual((await s.api('GET', '/compte', undefined, porteur(jeton))).corps, { installe: true, connecte: true, demo: false, nom: 'Alex' });
});

test('démonstration : elle ne voit ni ne modifie rien de l\'arbitre, quoi qu\'elle envoie', async () => {
  await s.api('POST', '/matchs', { ...FICHE, notes: 'privé' }, porteur(jeton));
  const { corps: { jeton: demo } } = await s.api('POST', '/connexion', { demo: true });
  const { corps: vus } = await s.api('GET', '/matchs', undefined, porteur(demo));
  assert.equal(JSON.stringify(vus).includes('privé'), false);
  for (const m of vus) assert.equal((await s.api('DELETE', `/matchs/${m.id}`, undefined, porteur(demo))).status, 204);
  assert.equal((await s.api('GET', '/matchs', undefined, porteur(jeton))).corps.length, 1);
  assert.equal((await s.api('GET', '/sauvegardes/derniere', undefined, porteur(demo))).status, 404);
  assert.deepEqual((await s.api('GET', '/claude', undefined, porteur(demo))).corps, { claude: false, qwen: false });
});

test('montre : son envoi sans connexion ne peut que créer un match, pas en lire', async () => {
  const { status, corps } = await s.api('POST', '/montre/comptes-rendus', compteRendu());
  assert.deepEqual([status, Object.keys(corps)], [201, ['id']]);
});

test('requêtes SQL glissées dans les textes : gardées comme du texte', async () => {
  const texte = "x'); DROP TABLE matchs; --";
  const { corps: m } = await s.api('POST', '/matchs', { ...FICHE, stade: texte, notes: texte }, porteur(jeton));
  await s.api('PUT', `/matchs/${m.id}/preparation`, { etape: texte, fait: true }, porteur(jeton));
  assert.equal((await s.api('GET', `/matchs/${m.id}`, undefined, porteur(jeton))).corps.match.stade, texte);
  assert.deepEqual((await s.api('GET', `/matchs/${m.id}/preparation`, undefined, porteur(jeton))).corps, [texte]);
  await s.api('GET', `/claude/${encodeURIComponent(texte)}`, undefined, porteur(jeton));
  assert.ok((await s.api('GET', '/matchs', undefined, porteur(jeton))).corps.length > 1);
});
