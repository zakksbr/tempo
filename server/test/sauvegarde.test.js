// Tests des copies de la base : contenu, nombre gardé, et téléchargement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { creerApp } from '../src/app.js';
import { ouvrirBase } from '../src/base.js';
import { aujourdhui } from '../src/dates.js';
import { creerSauvegardes } from '../src/sauvegarde.js';

function nouvelleBase() {
  const dossier = mkdtempSync(join(tmpdir(), 'tempo-'));
  const chemin = join(dossier, 'tempo.db');
  const db = ouvrirBase(chemin);
  db.prepare("INSERT INTO echanges (date, type) VALUES ('x', 'matchs')").run();
  return { db, chemin, copies: join(dossier, 'sauvegarde') };
}

test('copie du jour : complète, faite une seule fois', () => {
  const { db, chemin, copies } = nouvelleBase();
  const sauvegardes = creerSauvegardes(chemin);
  sauvegardes.programmer();
  assert.deepEqual(readdirSync(copies), [`tempo-${aujourdhui()}.db`]);
  db.prepare("INSERT INTO echanges (date, type) VALUES ('y', 'matchs')").run();
  sauvegardes.programmer();
  assert.equal(ouvrirBase(sauvegardes.derniere().chemin).prepare('SELECT COUNT(*) AS n FROM echanges').get().n, 1);
});

test('quatorze copies gardées, les autres fichiers ne sont pas touchés', () => {
  const { chemin, copies } = nouvelleBase();
  const sauvegardes = creerSauvegardes(chemin);
  for (let j = 1; j <= 16; j += 1) sauvegardes.copier(`2026-12-${String(j).padStart(2, '0')}`);
  writeFileSync(join(copies, 'a-moi.db'), '');
  sauvegardes.copier('2026-12-17');
  const restants = readdirSync(copies).sort();
  assert.equal(restants.length, 15);
  assert.equal(restants[0], 'a-moi.db');
  assert.equal(restants[1], 'tempo-2026-12-04.db');
});

test('API : état, téléchargement, et rien pour la démonstration', async (t) => {
  const { db, chemin } = nouvelleBase();
  const sauvegardes = creerSauvegardes(chemin);
  const ouvrir = async (app) => {
    const serveur = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
    t.after(() => serveur.close());
    return (route) => fetch(`http://localhost:${serveur.address().port}/api/sauvegardes${route}`);
  };
  const api = await ouvrir(creerApp(db, { sauvegardes }));
  assert.deepEqual(await (await api('')).json(), { derniere: null, nombre: 0 });
  assert.equal((await api('/derniere')).status, 404);
  sauvegardes.copier();
  assert.equal((await (await api('')).json()).nombre, 1);
  const fichier = await api('/derniere');
  assert.match(fichier.headers.get('content-disposition'), /tempo-\d{4}-\d{2}-\d{2}\.db/);
  assert.equal(Buffer.from(await fichier.arrayBuffer()).subarray(0, 15).toString(), 'SQLite format 3');

  const demo = await ouvrir(creerApp(ouvrirBase(':memory:')));
  assert.equal(await (await demo('')).json(), null);
  assert.equal((await demo('/derniere')).status, 404);
});
