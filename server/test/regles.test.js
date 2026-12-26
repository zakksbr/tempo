// Règles et validations : ce qui est accepté, corrigé ou refusé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTEURS, CRITERES, DOMAINES, MOTIFS, PALETTE, THEMES, dureeParDefaut, indexCouleur, validerBilan, validerCompteRendu, validerConseil,
  validerDebrief, validerEvenement, validerMatch, validerNote, validerTerrain,
} from '../src/regles.js';
import { FICHE, compteRendu } from '../essai.js';

test('listes : clés uniques, chaque critère a un domaine et un thème connus', () => {
  for (const liste of [CRITERES, DOMAINES, THEMES]) assert.equal(new Set(liste.map((x) => x.cle)).size, liste.length);
  assert.equal(CRITERES.length, 20);
  for (const c of CRITERES) {
    assert.ok(DOMAINES.some((d) => d.cle === c.domaine), c.cle);
    assert.ok(THEMES.some((t) => t.cle === c.theme), c.cle);
  }
});

test('couleur de la montre : retrouvée dans la palette, bleu par défaut', () => {
  PALETTE.forEach((hex, i) => assert.equal(indexCouleur(Number(hex.replace('#', '0x'))), i));
  for (const inconnue of [0x123456, undefined, null, '#EB5757', NaN]) assert.equal(indexCouleur(inconnue), 0);
});

test('fiche minimale : valeurs par défaut, abréviations en majuscules', () => {
  const { match } = validerMatch({ ...FICHE, equipe_dom: ' aur ' });
  assert.deepEqual(match, {
    date: FICHE.date, stade: '', equipe_dom: 'AUR', equipe_ext: 'BRU', nom_dom: '', nom_ext: '', couleur_dom: 0, couleur_ext: 4, competition: 0,
    categorie: 1, duree: 45, carton_blanc: 1, role: 0, notes: '', epreuve: '', score_dom: null, score_ext: null, indemnite: null,
  });
});

test('durée : 40 min pour les U15, 45 au-dessus, réglable de 20 à 60', () => {
  assert.deepEqual([0, 1, 2, 3].map(dureeParDefaut), [40, 45, 45, 45]);
  assert.equal(validerMatch({ ...FICHE, categorie: 0 }).match.duree, 40);
  assert.equal(validerMatch({ ...FICHE, categorie: 0, duree: 30 }).match.duree, 30);
  for (const duree of [19, 61, 45.5, 'x']) assert.equal(validerMatch({ ...FICHE, duree }).erreurs.length, 1, duree);
});

test('date : elle doit exister', () => {
  for (const date of ['2026-12-20T15:00', '2028-02-29T00:00', '2026-01-01T23:59']) assert.ok(validerMatch({ ...FICHE, date }).match, date);
  for (const date of ['2026-02-29T15:00', '2026-13-01T15:00', '2026-04-31T15:00', '2026-12-20T24:00', '2026-12-20T15:60', '2026-12-20', '2026-12-20T15:00:00', '20/12/2026', '', null]) {
    assert.deepEqual(validerMatch({ ...FICHE, date }).erreurs, ['date : format AAAA-MM-JJTHH:MM'], date);
  }
});

test('score saisi : les deux équipes ou aucune, de 0 à 99', () => {
  const score = (score_dom, score_ext) => validerMatch({ ...FICHE, score_dom, score_ext });
  assert.deepEqual([score('', null).match.score_dom, score('3', 0).match.score_dom, score('3', 0).match.score_ext], [null, 3, 0]);
  for (const [dom, ext] of [[1, ''], [null, 2], [-1, 0], [100, 0], [1.5, 0]]) assert.ok(score(dom, ext).erreurs, `${dom}-${ext}`);
});

test('indemnité : virgule ou point, arrondie au centime', () => {
  const indemnite = (valeur) => validerMatch({ ...FICHE, indemnite: valeur });
  assert.deepEqual(['42,5', '42.505', 0, ''].map((v) => indemnite(v).match.indemnite), [42.5, 42.51, 0, null]);
  for (const v of ['-1', 'beaucoup', 10_000]) assert.ok(indemnite(v).erreurs, v);
});

test('fiche : plusieurs erreurs données ensemble, corps absent refusé', () => {
  assert.equal(validerMatch({ date: 'x', equipe_dom: '', equipe_ext: 'TROPLONG' }).erreurs.length, 3);
  assert.ok(validerMatch(undefined).erreurs);
});

test('notes d\'après-match : coupées à 5000 caractères, ressenti de 1 à 5', () => {
  assert.equal(validerBilan({ bilan: 'a'.repeat(6000) }).bilan.bilan.length, 5000);
  assert.equal(validerBilan({ ressenti: 5 }).bilan.ressenti, 5);
  for (const ressenti of [0, 6, 2.5, 'x']) assert.ok(validerBilan({ ressenti }).erreurs, ressenti);
});

test('constat, note, conseil : textes nettoyés, valeurs inconnues refusées', () => {
  assert.deepEqual(validerDebrief({ constat: ' a ' }), { constat: 'a', a_travailler: '' });
  assert.deepEqual(validerNote({ niveau: '3' }).note, { niveau: 3, auteur: 'arbitre', raison: '' });
  for (const corps of [undefined, { niveau: 0 }, { niveau: 5 }, { niveau: 2, auteur: 'moi' }]) assert.ok(validerNote(corps).erreurs);
  assert.deepEqual(AUTEURS, ['propose', 'arbitre', 'observateur']);
  assert.equal(validerConseil({ theme: 'parole', type: 'exercice', texte: 'x', fait: true }).conseil.fait, 1);
  assert.equal(validerConseil({}).erreurs.length, 3);
});

test('événement : champs propres à chaque type', () => {
  const lire = (corps) => validerEvenement({ eq: 0, min: '45+2', ...corps });
  assert.deepEqual(lire({ type: 'but', num: '' }).evenement, { type: 'but', eq: 0, num: null, min: '45+2' });
  assert.deepEqual(lire({ type: 'remplacement', num: 4, entrant: '14' }).evenement, { type: 'remplacement', eq: 0, num: 4, min: '45+2', entrant: 14 });
  assert.deepEqual(lire({ type: 'carton', num: 4, c: 'B', motif: 'A1' }).evenement, { type: 'carton', eq: 0, num: 4, min: '45+2', c: 'B', motif: null });
});

test('événement : motif de la bonne famille, équipe et minute obligatoires', () => {
  const carton = (c, motif) => validerEvenement({ type: 'carton', eq: 1, min: '10', c, motif });
  for (const motif of Object.keys(MOTIFS)) {
    assert.equal(carton('J', motif).erreurs === undefined, motif.startsWith('A'), motif);
    assert.equal(carton('R', motif).erreurs === undefined, motif.startsWith('E'), motif);
  }
  assert.ok(carton('V').erreurs);
  assert.ok(carton('J', 'constructor').erreurs);
  assert.ok(validerEvenement({ type: 'tab', eq: 0, min: '10' }).erreurs);
  for (const eq of ['', null, 2, undefined]) assert.ok(validerEvenement({ type: 'but', eq, min: '10' }).erreurs, eq);
  for (const min of ['', '0', '45+', '+2', '45+0', '1000', '10\'', '-5']) assert.ok(validerEvenement({ type: 'but', eq: 0, min }).erreurs, min);
});

test('terrain : toutes les mesures, dans des bornes possibles', () => {
  const terrain = { x: 0, y: -12.5, angle: 90, longueur: 100, largeur: 60 };
  assert.deepEqual(validerTerrain({ ...terrain, angle: '90' }), terrain);
  for (const faux of [{ longueur: 20 }, { largeur: 101 }, { x: '' }, { y: null }, { angle: 'nord' }, { angle: 361 }, { x: Infinity }]) assert.equal(validerTerrain({ ...terrain, ...faux }), null);
  assert.equal(validerTerrain(undefined), null);
});

test('compte rendu de la montre : accepté avec ou sans les champs facultatifs', () => {
  assert.ok(validerCompteRendu(compteRendu()));
  assert.ok(validerCompteRendu(compteRendu({ tab: { premier: 0, tirs: [{ eq: 0, ok: true }] }, sprints: undefined, journal: null })));
  assert.equal(validerCompteRendu(null), false);
  assert.equal(validerCompteRendu('x'), false);
});
