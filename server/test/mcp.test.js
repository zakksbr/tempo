// Connecteur Claude : protocole et outils, avec le processus et l'API réels.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';

const CONNECTEUR = fileURLToPath(new URL('../../mcp/index.js', import.meta.url));
const requetes = [];
const connecteurs = [];
let serveur;
let url;

function lancer(adresse) {
  const processus = spawn(process.execPath, [CONNECTEUR], { env: { ...process.env, TEMPO_ADRESSE: adresse } });
  connecteurs.push(processus);
  const attentes = new Map();
  createInterface({ input: processus.stdout }).on('line', (l) => { const r = JSON.parse(l); attentes.get(r.id)?.(r); });
  let n = 0;
  const demander = (method, params) => new Promise((ok) => {
    n += 1;
    attentes.set(n, ok);
    processus.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`);
  });
  const outil = async (name, parametres) => (await demander('tools/call', { name, arguments: parametres })).result;
  return { processus, demander, outil };
}

before(async () => {
  const app = creerApp(ouvrirBase(':memory:'));
  serveur = app.listen(0);
  serveur.on('request', (req) => requetes.push(req.method));
  await new Promise((ok) => { serveur.once('listening', ok); });
  url = `http://localhost:${serveur.address().port}`;
  const poster = (chemin, corps, method = 'POST') => fetch(`${url}/api${chemin}`, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps),
  }).then((r) => r.json());
  const un = await poster('/matchs', { date: '2026-01-10T15:00', equipe_dom: 'CUB', equipe_ext: 'MED', nom_dom: 'Cubnezais' });
  await poster('/montre/comptes-rendus', { matchId: un.id, debut: 1768053600, equipes: ['CUB', 'MED'], periodes: [], journal: [{ type: 'but', eq: 0, num: 9, min: '12' }] });
  await poster(`/matchs/${un.id}/debrief/placement`, { constat: 'Trop dans l\'axe.' }, 'PUT');
  await poster(`/matchs/${un.id}/notes/diagonale`, { niveau: 2, auteur: 'propose', raison: 'Trop axial.' }, 'PUT');
  const deux = await poster('/matchs', { date: '2026-01-17T15:00', equipe_dom: 'PAU', equipe_ext: 'TAI' }); // sans timeline
  await poster(`/matchs/${deux.id}/notes/sifflet`, { niveau: 4 }, 'PUT');
  await poster('/conseils', { theme: 'placement', type: 'exercice', texte: 'Tenir la diagonale' });
  requetes.length = 0;
});

after(() => { serveur.close(); connecteurs.forEach((c) => c.kill()); });

test('protocole : ouverture, liste des outils, méthode inconnue', async () => {
  const { processus, demander } = lancer(url);
  const { result } = await demander('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  assert.equal(result.protocolVersion, '2025-03-26');
  processus.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  const { result: { tools } } = await demander('tools/list');
  assert.deepEqual(tools.map((t) => t.name), ['saison', 'match', 'theme']);
  assert.ok(tools.every((t) => t.annotations.readOnlyHint));
  assert.equal((await demander('resources/list')).error.code, -32601);
});

test('outils : saison, match avec ou sans timeline, thème, sans rien écrire dans Tempo', async () => {
  const { outil } = lancer(url);
  const saison = (await outil('saison')).content[0].text;
  assert.match(saison, /- 2026-01-10 : Cubnezais 1-0 MED, central/);
  assert.match(saison, /Diagonale et anticipation \(thème placement\) : PA/);
  const match = (await outil('match', { match: '2026-01-10' })).content[0].text;
  assert.match(match, /12' BUT 9 CUB/);
  assert.match(match, /Diagonale et anticipation : PA \(à confirmer\)\. Trop axial\./);
  assert.match((await outil('match', { match: '2' })).content[0].text, /Pas de timeline[\s\S]*Coup de sifflet net : PF/);
  assert.match((await outil('match', { match: '2025-01-01' })).content[0].text, /Aucun match .*2026-01-17 PAU - TAI/);
  const theme = (await outil('theme', { theme: 'placement' })).content[0].text;
  assert.match(theme, /Trop dans l'axe\.[\s\S]*## Exercices\n\n- Tenir la diagonale/);
  assert.ok(requetes.length > 0 && requetes.every((m) => m === 'GET'));
});

test('serveur injoignable ou adresse absente : message clair', async () => {
  const injoignable = await lancer('http://127.0.0.1:9').outil('saison');
  assert.equal(injoignable.isError, true);
  assert.match(injoignable.content[0].text, /Tailscale/);
  assert.match((await lancer('').outil('saison')).content[0].text, /adresse/);
});
