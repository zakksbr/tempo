// Textes : lecture, ajouts, ressemblances, consignes envoyées aux modèles.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ajouterTexte, motsCommuns, racines, texteDe } from '../src/notes.js';
import { decrire, decrireLaSaison, demandeRapport, lireJson, nombresInconnus } from '../src/consignes.js';
import { choisir } from '../src/memoire.js';

test('texte reçu : nettoyé, vide si ce n\'en est pas un', () => {
  assert.deepEqual([' a ', '', null, undefined, 12, {}, ['a']].map(texteDe), ['a', '', '', '', '', '', '']);
});

test('ajout : à la ligne, une seule fois', () => {
  assert.equal(ajouterTexte('', ' a '), 'a');
  assert.equal(ajouterTexte('a\n', 'b'), 'a\nb');
  assert.equal(ajouterTexte('a\nb', 'b'), 'a\nb');
  assert.equal(ajouterTexte('a', '  '), 'a');
  assert.equal(ajouterTexte(), '');
});

test('racines : accents, majuscules et terminaisons ignorés, mots vides écartés', () => {
  assert.deepEqual([...racines('ÉTÉ Contesté contestation, le banc')], ['conte', 'banc']);
  assert.equal(racines('').size, 0);
  assert.equal(motsCommuns(racines('banc qui conteste'), racines('Contestation du BANC')), 2);
});

test('souvenirs : un texte trop long laisse la place au suivant', () => {
  const s = [{ mots: 'banc', texte: 'court' }, { mots: 'banc', texte: 'x'.repeat(50) }];
  assert.deepEqual(choisir('banc', s, { nombre: 2, place: 20 }), ['court']);
  assert.deepEqual(choisir('', [], { nombre: 2, place: 20 }), []);
  assert.deepEqual(choisir('rien en commun', s, { nombre: 1, place: 100 }), ['x'.repeat(50)]);
});

test('événement en une phrase : ce qui manque est dit, une fin de période n\'en est pas un', () => {
  const m = { nom_dom: 'Entente des Lilas', equipe_dom: 'LIL', nom_ext: '', equipe_ext: 'ROC' };
  assert.equal(decrire(m, { type: 'carton', couleur: 'R', min: '78\'', num: 7, eq: 0, motif: 'E4' }), '78\', carton rouge, n° 7, équipe Entente des Lilas, Faute grossière');
  assert.equal(decrire(m, { type: 'but', min: '', num: null, eq: 1, score: '0-1' }), 'but, numéro non noté, équipe ROC, score 0-1');
  assert.equal(decrire(m, { type: 'fin' }), null);
});

test('saison vide : rien d\'inventé, pas de rubrique vide', () => {
  assert.equal(decrireLaSaison({ matchs: [], niveaux: {}, priorites: [], enseignements: [] }), '');
});

test('demande de rapport : les faits, l\'événement, et le ton du dernier rapport s\'il existe', () => {
  const m = { nom_dom: '', equipe_dom: 'LIL', nom_ext: '', equipe_ext: 'ROC' };
  const sans = demandeRapport({ match: m, score: null, evenement: null, faits: 'le 7 pousse le 4', modele: null });
  assert.equal(sans.source, 'LIL - ROC\nle 7 pousse le 4');
  assert.equal(sans.consignes.includes('Imite son ton'), false);
  assert.ok(demandeRapport({ match: m, score: [1, 0], evenement: '78\', carton rouge', faits: 'x', modele: 'À la 78e' }).consignes.endsWith('À la 78e'));
});

test('réponse en JSON : texte autour toléré, réponse coupée refusée', () => {
  assert.deepEqual(lireJson('Voici : {"a":{"b":1}} voilà'), { a: { b: 1 } });
  for (const r of ['', 'rien', '{"a":', '} {']) assert.throws(() => lireJson(r), /illisible/);
});

test('nombres absents de la source : signalés une fois chacun', () => {
  assert.deepEqual(nombresInconnus('à la 78e, le 7 et le 7, puis 45', 'n° 7 à la 78e'), ['45']);
  assert.deepEqual(nombresInconnus('aucun', 'aucun'), []);
});
