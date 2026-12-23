// Critères à travailler d'abord, reprise d'une base plus ancienne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { prioriser, situer } from '../src/tendances.js';

const saison = (n) => Array.from({ length: n }, (_, i) => ({ id: i + 1, date: `2026-10-0${i + 1}T15:00` }));
const noter = (critere, niveaux) => niveaux.map((niveau, i) => ({ match_id: i + 1, critere, niveau, auteur: 'arbitre', raison: '' }));

test('priorités : trois critères au plus, un par thème, les plus faibles d\'abord, avec les exercices pas encore intégrés', () => {
  const notes = [
    ...noter('relationnel', [4, 2, 3, 3]), ...noter('diagonale', [2, 2, 2, 3]), ...noter('fautes', [2, 1, 1, 1]), ...noter('protection', [1, 1, 2, 2]),
    ...noter('rythme', [3, 2, 3, 2]), ...noter('sifflet', [1, 3, 3, 3]), ...noter('courage', [1, 1]),
  ];
  notes.find((n) => n.critere === 'fautes' && n.match_id === 4).raison = 'Tirages de maillot non vus.';
  const conseils = [
    { id: 1, theme: 'lecture', type: 'exercice', texte: 'ancien', fait: 0 }, { id: 2, theme: 'lecture', type: 'exercice', texte: 'récent', fait: 0 },
    { id: 3, theme: 'lecture', type: 'exercice', texte: 'intégré', fait: 1 }, { id: 4, theme: 'lecture', type: 'conseil', texte: 'principe', fait: 0 },
  ];
  const p = prioriser({ matchs: saison(4), notes, conseils });
  assert.deepEqual(p.map((x) => x.critere), ['fautes', 'diagonale', 'rythme']);
  assert.deepEqual(p[0].exercices.map((e) => e.texte), ['récent', 'ancien']);
  assert.equal(p[0].raison, 'Le 04/10 : Tirages de maillot non vus.');
  assert.equal(p[2].raison, 'À améliorer sur 2 des 4 matchs notés.');
  const niveaux = situer(saison(4), notes);
  assert.deepEqual([niveaux.fautes, niveaux.diagonale, niveaux.sifflet, niveaux.lois], [1, 2, 3, undefined]);
});

test('API : progrès', async () => {
  const serveur = creerApp(ouvrirBase(':memory:')).listen(0);
  const url = `http://localhost:${serveur.address().port}/api`;
  const envoyer = (chemin, corps, method = 'POST') => fetch(url + chemin, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });
  assert.deepEqual(await (await fetch(`${url}/progres`)).json(), { priorites: [], debriefsRetenus: 0 });
  for (const jour of ['01', '02', '03']) {
    const m = await (await envoyer('/matchs', { date: `2026-01-${jour}T15:00`, equipe_dom: 'A', equipe_ext: 'B' })).json();
    if (jour !== '03') await envoyer(`/matchs/${m.id}/bilan`, { bilan: 'Trop axial.', ressenti: null }, 'PUT');
    await envoyer(`/matchs/${m.id}/notes/diagonale`, { niveau: 1 }, 'PUT');
  }
  const { priorites, debriefsRetenus } = await (await fetch(`${url}/progres`)).json();
  assert.deepEqual(priorites, [{ critere: 'diagonale', theme: 'placement', raison: 'À améliorer sur 3 des 3 matchs notés.', exercices: [] }]);
  assert.equal(debriefsRetenus, 2); // sans notes à chaud, il n'y a rien à apprendre
  serveur.close();
});

test('base de la version précédente : rapports conservés', () => {
  const chemin = join(mkdtempSync(join(tmpdir(), 'tempo-')), 'tempo.db');
  const ancienne = new DatabaseSync(chemin);
  ancienne.exec(`CREATE TABLE matchs (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT);
    INSERT INTO matchs (date) VALUES ('2026-12-20');
    CREATE TABLE redactions (id INTEGER PRIMARY KEY AUTOINCREMENT, match_id INTEGER NOT NULL REFERENCES matchs(id) ON DELETE CASCADE,
      type TEXT NOT NULL, demande TEXT NOT NULL, etat TEXT NOT NULL DEFAULT 'attente', resultat TEXT NOT NULL DEFAULT 'null',
      erreur TEXT, cree_le TEXT NOT NULL, debut_le TEXT, fini_le TEXT);
    INSERT INTO redactions (match_id, type, demande, etat, cree_le) VALUES (1, 'rapport', '{}', 'pret', 'x');`);
  ancienne.close();
  for (let i = 0; i < 2; i += 1) { // la deuxième ouverture ne refait rien
    const db = ouvrirBase(chemin);
    assert.equal(db.prepare('SELECT match_id FROM redactions').get().match_id, 1);
    db.close();
  }
});
