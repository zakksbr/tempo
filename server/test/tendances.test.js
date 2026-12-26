// Niveaux et priorités, calculés sans modèle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prioriser, situer } from '../src/tendances.js';

const matchs = [1, 2, 3, 4, 5].map((id) => ({ id, date: `2026-0${id}-10T15:00` }));
const suite = (critere, niveaux) => niveaux.map((niveau, i) => ({ match_id: i + 1, critere, niveau, raison: '' }));

test('niveau actuel : les trois derniers matchs notés, dans l\'ordre des matchs et non des notes', () => {
  assert.deepEqual(situer(matchs, suite('lois', [1, 1, 4, 4, 4])), { lois: 4 });
  assert.deepEqual(situer(matchs, suite('lois', [1, 1, 4, 4, 4]).reverse()), { lois: 4 });
  assert.deepEqual(situer(matchs, [{ match_id: 5, critere: 'sifflet', niveau: 2 }]), { sifflet: 2 });
  assert.deepEqual(situer([], []), {});
});

test('note d\'un match effacé ou d\'un critère inconnu : ignorée', () => {
  assert.deepEqual(situer(matchs, [{ match_id: 99, critere: 'lois', niveau: 1 }, { match_id: 1, critere: 'ancien', niveau: 1 }]), {});
});

test('priorité : à partir de trois matchs notés seulement', () => {
  assert.deepEqual(prioriser({ matchs, notes: suite('lois', [1, 1]), conseils: [] }), []);
  assert.deepEqual(prioriser({ matchs, notes: suite('lois', [1, 1, 1]), conseils: [] }), [{ critere: 'lois', theme: 'lecture', raison: 'À améliorer sur 3 des 3 matchs notés.', exercices: [] }]);
});

test('priorité : la raison vient du dernier match faible qui en donne une', () => {
  const notes = suite('lois', [2, 2, 3, 2, 2]);
  notes[0].raison = 'ancienne';
  notes[3].raison = 'touche mal jouée';
  assert.equal(prioriser({ matchs, notes, conseils: [] })[0].raison, 'Le 10/04 : touche mal jouée');
});

test('un critère redevenu bon ne se travaille plus, un exercice intégré ne se propose plus', () => {
  assert.deepEqual(prioriser({ matchs, notes: suite('lois', [1, 1, 3, 3, 4]), conseils: [] }), []);
  const conseils = [{ id: 1, theme: 'lecture', type: 'exercice', texte: 'fait', fait: 1 }, { id: 2, theme: 'lecture', type: 'exercice', texte: 'a', fait: 0 },
    { id: 3, theme: 'lecture', type: 'exercice', texte: 'b', fait: 0 }, { id: 4, theme: 'parole', type: 'exercice', texte: 'c', fait: 0 }, { id: 5, theme: 'lecture', type: 'conseil', texte: 'd', fait: 0 }];
  assert.deepEqual(prioriser({ matchs, notes: suite('lois', [1, 1, 1]), conseils })[0].exercices, [{ id: 3, texte: 'b' }, { id: 2, texte: 'a' }]);
});

test('entrées laissées intactes', () => {
  const notes = Object.freeze(suite('lois', [1, 1, 1]).map(Object.freeze));
  prioriser({ matchs: Object.freeze(matchs), notes, conseils: Object.freeze([]) });
  situer(matchs, notes);
});
