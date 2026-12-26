// Connecteur Claude : protocole et outils, avec le processus et l'API réels.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { CRITERES, NIVEAUX, THEMES } from '../src/regles.js';
import { OUTILS } from '../../mcp/outils.js';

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
  const un = await poster('/matchs', { date: '2026-01-10T15:00', equipe_dom: 'LYS', equipe_ext: 'VAL', nom_dom: 'Lys-sur-Mer' });
  await poster('/montre/comptes-rendus', { matchId: un.id, debut: 1768053600, equipes: ['LYS', 'VAL'], periodes: [], journal: [{ type: 'but', eq: 0, num: 9, min: '12' }] });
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
  assert.deepEqual(tools.map((t) => t.name), ['saison', 'match', 'theme', 'ajouter_notes', 'noter_critere', 'exercice', 'retenir']);
  assert.deepEqual(tools.filter((t) => t.annotations.readOnlyHint).map((t) => t.name), ['saison', 'match', 'theme']);
  assert.equal((await demander('resources/list')).error.code, -32601);
});

test('lecture : saison, match avec ou sans timeline, thème, sans rien écrire dans Tempo', async () => {
  const { outil } = lancer(url);
  const saison = (await outil('saison')).content[0].text;
  assert.match(saison, /- 2026-01-10 : Lys-sur-Mer 1-0 VAL, central/);
  assert.match(saison, /Diagonale et anticipation \(thème placement\) : PA/);
  const match = (await outil('match', { match: '2026-01-10' })).content[0].text;
  assert.match(match, /12' BUT 9 LYS/);
  assert.match(match, /Diagonale et anticipation : PA \(à confirmer\)\. Trop axial\./);
  assert.match((await outil('match', { match: '2' })).content[0].text, /Pas de timeline[\s\S]*Coup de sifflet net : PF/);
  assert.match((await outil('match', { match: '2025-01-01' })).content[0].text, /Aucun match .*2026-01-17 PAU - TAI/);
  const theme = (await outil('theme', { theme: 'placement' })).content[0].text;
  assert.match(theme, /Trop dans l'axe\.[\s\S]*## Exercices\n\n- n° 1 : Tenir la diagonale/);
  assert.ok(requetes.length > 0 && requetes.every((m) => m === 'GET'));
});

test('écriture : ajouts à la suite, note remplacée, observateur protégé, conclusion retenue', async () => {
  const { outil } = lancer(url);
  const dire = async (nom, p) => { const r = await outil(nom, p); return [r.isError === true, r.content[0].text]; };
  const lireMatch = async () => (await fetch(`${url}/api/matchs/1`)).json();

  await dire('ajouter_notes', { match: '2026-01-10', texte: 'Match calme.' });
  await dire('ajouter_notes', { match: '2026-01-10', texte: 'Froid.' });
  assert.equal((await lireMatch()).match.bilan, 'Match calme.\nFroid.');

  const [, note] = await dire('noter_critere', { match: '1', critere: 'diagonale', niveau: 'QA', raison: 'Angle tenu.' });
  assert.match(note, /QA\. Angle tenu\.\nNote remplacée : PA \(à confirmer\)\. Trop axial\./);
  await fetch(`${url}/api/matchs/1/notes/courage`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"niveau":1,"auteur":"observateur"}' });
  assert.deepEqual(await dire('noter_critere', { match: '1', critere: 'courage', niveau: 'PF', raison: 'x' }), [true, 'Rien n\'a été enregistré : note déjà donnée par l\'observateur.']);

  assert.match((await dire('exercice', { acquis: 1 }))[1], /acquis : Tenir la diagonale/);
  assert.match((await dire('exercice', { theme: 'sifflet', texte: 'Varier le sifflet' }))[1], /n° 2 ajouté dans Sifflet/);
  assert.equal((await dire('retenir', { texte: 'x'.repeat(401) }))[0], true);
  await dire('retenir', { texte: 'Décroche quand le match est calme (10/01).', theme: 'lecture' });
  assert.match((await outil('saison')).content[0].text, /## Conclusions déjà retenues\n\n- Lecture du jeu : Décroche quand le match est calme/);
  assert.equal((await dire('ajouter_notes', { match: '2030-01-01', texte: 'x' }))[0], true);
});

test('serveur injoignable ou adresse absente : message clair', async () => {
  const injoignable = await lancer('http://127.0.0.1:9').outil('saison');
  assert.equal(injoignable.isError, true);
  assert.match(injoignable.content[0].text, /Tailscale/);
  assert.match((await lancer('').outil('saison')).content[0].text, /adresse/);
});

test('demandes mal formées : une erreur, et le connecteur continue', async () => {
  const { processus, demander, outil } = lancer(url);
  const reponses = [];
  createInterface({ input: processus.stdout }).on('line', (l) => { const r = JSON.parse(l); if (r.id === null) reponses.push(r.error.code); });
  for (const ligne of ['{cassé', 'null', '12', '"x"', '', '[]']) processus.stdin.write(`${ligne}\n`);
  assert.deepEqual((await demander('ping', null)).result, {});
  assert.deepEqual(reponses, [-32700, -32600, -32600, -32600]);
  assert.ok((await demander('initialize', null)).result.protocolVersion);
  assert.equal((await demander('tools/call', null)).result.isError, true);
  assert.equal((await demander('toString')).error.code, -32601);
  for (const nom of ['match', 'theme', 'noter_critere', 'ajouter_notes', 'inconnu', 'constructor']) {
    const r = await outil(nom, null);
    assert.equal(typeof r.content[0].text, 'string', nom);
    assert.equal(/undefined|Cannot|TypeError/.test(r.content[0].text), false, `${nom} : ${r.content[0].text}`);
  }
});

test('lecture seule : les outils d\'écriture n\'existent pas', async () => {
  process.env.TEMPO_LECTURE_SEULE = '1';
  const { demander, outil } = lancer(url);
  delete process.env.TEMPO_LECTURE_SEULE;
  assert.deepEqual((await demander('tools/list')).result.tools.map((o) => o.name), ['saison', 'match', 'theme']);
  assert.match((await outil('retenir', { texte: 'x' })).content[0].text, /Outil inconnu/);
});

test('listes du connecteur : celles du serveur', () => {
  const proprietes = (nom) => OUTILS.find((o) => o.name === nom).inputSchema.properties;
  assert.deepEqual(proprietes('noter_critere').critere.enum, CRITERES.map((c) => c.cle));
  assert.deepEqual(proprietes('noter_critere').niveau.enum, NIVEAUX.map((n) => n.code));
  assert.deepEqual(proprietes('theme').theme.enum, THEMES.map((t) => t.cle));
});

test('extension assemblée : même version partout, tous les fichiers dedans', (t) => {
  const mcp = (nom) => fileURLToPath(new URL(`../../mcp/${nom}`, import.meta.url));
  const manifeste = JSON.parse(readFileSync(mcp('manifest.json'), 'utf8'));
  assert.equal(JSON.parse(readFileSync(mcp('package.json'), 'utf8')).version, manifeste.version);
  assert.ok(readFileSync(mcp('index.js'), 'utf8').includes(`version: '${manifeste.version}'`));
  assert.deepEqual(manifeste.tools.map((o) => o.name), OUTILS.map((o) => o.name));
  const dossier = mkdtempSync(join(tmpdir(), 'tempo-mcp-'));
  t.after(() => rmSync(dossier, { recursive: true, force: true }));
  execFileSync(process.execPath, [mcp('assembler.js'), join(dossier, 'x.mcpb'), 'https://tempo.example']);
  const contenu = readFileSync(join(dossier, 'x.mcpb')).toString('latin1');
  for (const f of ['manifest.json', 'mcp/index.js', 'mcp/outils.js']) assert.ok(contenu.includes(f), f);
});
