// Base : ouverture répétée, anciennes versions, effacements en cascade, commandes du serveur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { ouvrirBase } from '../src/base.js';
import { creerSauvegardes } from '../src/sauvegarde.js';
import { FICHE, compteRendu, demarrer } from '../essai.js';

const src = (nom) => fileURLToPath(new URL(`../src/${nom}`, import.meta.url));
function dossier(t) {
  const d = mkdtempSync(join(tmpdir(), 'tempo-test-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  return d;
}
const lancer = (nom, base) => execFileSync(process.execPath, ['--no-warnings', src(nom)], { env: { ...process.env, TEMPO_BASE: base }, encoding: 'utf8' });

test('base ouverte deux fois : même structure, dossier créé au besoin', (t) => {
  const chemin = join(dossier(t), 'a', 'b', 'tempo.db');
  const structure = () => {
    const db = ouvrirBase(chemin);
    const s = db.prepare('SELECT name, sql FROM sqlite_master ORDER BY name').all();
    db.close();
    return s;
  };
  assert.deepEqual(structure(), structure());
});

test('match supprimé : tout ce qui s\'y rattache part avec lui, le reste ne bouge pas', async (t) => {
  const s = await demarrer({ claude: { demander: async () => ({ texte: 'Rapport.' }) } });
  t.after(s.fermer);
  const ids = [];
  for (const debut of [1_768_053_600, 1_768_658_400]) {
    const { corps: { id } } = await s.api('POST', '/matchs', FICHE);
    ids.push(id);
    await s.api('POST', '/montre/comptes-rendus', compteRendu({ matchId: id, debut }));
    await s.api('PUT', `/matchs/${id}/debrief/parole`, { constat: 'x' });
    await s.api('PUT', `/matchs/${id}/notes/lois`, { niveau: 2 });
    await s.api('PUT', `/matchs/${id}/preparation`, { etape: 'Sifflet', fait: true });
    await s.api('POST', `/matchs/${id}/debrief`, { debrief: 'Bien.' });
    await s.api('POST', `/matchs/${id}/rapports`, { faits: 'x' });
  }
  const tables = ['comptes_rendus', 'debriefs', 'notes', 'preparation', 'echanges_claude', 'redactions'];
  const compter = () => tables.map((nom) => s.db.prepare(`SELECT COUNT(*) AS n FROM ${nom}`).get().n);
  assert.deepEqual(compter(), [2, 2, 2, 2, 2, 2]);
  assert.equal((await s.api('DELETE', `/matchs/${ids[0]}`)).status, 204);
  assert.deepEqual(compter(), [1, 1, 1, 1, 1, 1]);
  assert.equal((await s.api('DELETE', `/matchs/${ids[0]}`)).status, 204);
});

test('mot de passe oublié : le compte part, les matchs restent', (t) => {
  const chemin = join(dossier(t), 'tempo.db');
  const db = ouvrirBase(chemin);
  db.exec("INSERT INTO compte VALUES (1, 'Alex', 's', 'e'); INSERT INTO sessions VALUES ('x', 'y'); INSERT INTO matchs (date, equipe_dom, equipe_ext, cree_le, modifie_le) VALUES ('d', 'A', 'B', 'c', 'm')");
  db.close();
  assert.match(lancer('oublier.js', chemin), /Compte effacé/);
  const relue = new DatabaseSync(chemin);
  assert.deepEqual(['compte', 'sessions', 'matchs'].map((nom) => relue.prepare(`SELECT COUNT(*) AS n FROM ${nom}`).get().n), [0, 0, 1]);
  relue.close();
});

test('copie à la demande : complète et lisible', (t) => {
  const d = dossier(t);
  ouvrirBase(join(d, 'tempo.db')).close();
  assert.match(lancer('sauvegarde.js', join(d, 'tempo.db')), /Copie de .*tempo-\d{4}-\d{2}-\d{2}\.db/);
  const [copie] = readdirSync(join(d, 'sauvegarde'));
  const db = new DatabaseSync(join(d, 'sauvegarde', copie));
  assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  db.close();
});

test('sauvegarde impossible : signalée, sans arrêter le serveur', (t) => {
  const d = dossier(t);
  writeFileSync(join(d, 'sauvegarde'), 'un fichier à la place du dossier');
  const plainte = t.mock.method(console, 'error', () => {});
  t.mock.timers.enable({ apis: ['setInterval'] });
  creerSauvegardes(join(d, 'tempo.db')).programmer();
  assert.equal(plainte.mock.callCount(), 1);
  assert.match(plainte.mock.calls[0].arguments[0], /^Sauvegarde impossible/);
});

test('serveur lancé pour de bon : API, site, fichiers gardés par le navigateur, copie du jour', async (t) => {
  const d = dossier(t);
  mkdirSync(join(d, 'web', 'assets'), { recursive: true });
  writeFileSync(join(d, 'web', 'index.html'), '<p>Tempo</p>');
  writeFileSync(join(d, 'web', 'assets', 'app-1a2b.js'), '1');
  const port = 20_000 + (process.pid % 20_000);
  const p = spawn(process.execPath, ['--no-warnings', src('index.js')], { env: { PATH: process.env.PATH, TEMPO_PORT: port, TEMPO_BASE: join(d, 'tempo.db'), TEMPO_WEB: join(d, 'web') } });
  t.after(() => p.kill());
  await new Promise((ok, non) => { p.stdout.once('data', ok); p.once('exit', () => non(new Error('serveur arrêté'))); });
  const lire = (chemin) => fetch(`http://127.0.0.1:${port}${chemin}`);
  assert.deepEqual(await (await lire('/api/compte')).json(), { installe: false, connecte: false, demo: false, nom: null });
  assert.equal((await lire('/api/matchs')).status, 401);
  for (const page of ['/', '/index.html', '/une/adresse/du/site']) assert.equal(await (await lire(page)).text(), '<p>Tempo</p>', page);
  const fichier = await lire('/assets/app-1a2b.js');
  assert.match(fichier.headers.get('cache-control'), /max-age=31536000, immutable/);
  assert.match((await lire('/')).headers.get('cache-control'), /max-age=0/);
  assert.equal((await lire('/assets/absent.js')).status, 404);
  assert.equal((await lire('/%2e%2e/tempo.db')).headers.get('content-type')?.includes('html'), true);
  assert.equal(readdirSync(join(d, 'sauvegarde')).length, 1);
  assert.ok(existsSync(join(d, 'tempo.db')));
});
