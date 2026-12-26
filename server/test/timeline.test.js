// Timeline, données et export d'un match, à partir du compte rendu de la montre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { construireTimeline, donnees, duree, enMarkdown, minuteFin, score } from '../src/timeline.js';
import { compteRendu } from '../essai.js';

const { debut } = compteRendu();
const lignes = (reste, final) => construireTimeline(compteRendu(reste), final);

test('durée : minutes et secondes, jamais négative', () => {
  assert.deepEqual([0, 59.6, 112, 3600, -5, null, undefined].map(duree), ['0:00', '1:00', '1:52', '60:00', '0:00', '0:00', '0:00']);
});

test('fin de période : pendant le temps réglementaire, à la seconde près, puis dans le temps additionnel', () => {
  const fin = (secondes, depart = 45) => minuteFin({ depart, duree: 45, debut: 0, fin: secondes });
  assert.deepEqual([fin(44 * 60), fin(45 * 60 - 1), fin(45 * 60), fin(46 * 60 + 59), fin(47 * 60)], ['90', '90', '90+1', '90+2', '90+3']);
  assert.equal(minuteFin({ depart: 105, duree: 15, debut: 0, fin: 16 * 60 }), '120+2');
});

test('ordre : par instant, l\'événement avant la fin de période au même instant', () => {
  const fin = debut + 46 * 60;
  const l = lignes({ journal: [{ type: 'but', eq: 1, num: 7, min: '45+1', ts: fin }, { type: 'but', eq: 0, num: 9, min: '3', ts: debut + 150 }] });
  assert.deepEqual(l.map((x) => x.type), ['but', 'but', 'fin', 'fin']);
  assert.deepEqual(l.map((x) => x.score), ['1-0', '1-1', '1-1', '1-1']);
});

test('période sans fin : pas de ligne, le reste s\'affiche', () => {
  const [premiere, seconde] = compteRendu().periodes;
  const l = lignes({ periodes: [premiere, { ...seconde, fin: null }] });
  assert.deepEqual(l.filter((x) => x.type === 'fin').map((x) => x.nom), ['1re mi-temps']);
});

test('score final différent des buts notés : aucun score intermédiaire', () => {
  assert.ok(lignes({}, [3, 0]).every((x) => x.score === undefined));
  assert.deepEqual(score(compteRendu()), [1, 0]);
  assert.deepEqual(score(compteRendu({ journal: [{ type: 'but', eq: 2 }, { type: 'but' }] })), [0, 0]);
  assert.deepEqual(score({}), [0, 0]);
});

test('chaque type d\'événement a sa phrase', () => {
  const l = lignes({
    journal: [
      { type: 'carton', eq: 0, num: 4, c: 'R', motif: 'E4', min: '20', ts: 1 }, { type: 'carton', eq: 0, num: 4, c: 'J', min: '21', ts: 2 },
      { type: 'carton', eq: 1, num: 8, c: 'B', min: '22', ts: 3 }, { type: 'remplacement', eq: 1, num: 8, entrant: 14, min: '23', ts: 4 },
      { type: 'remplacement', eq: 1, min: '24', ts: 5 }, { type: 'blessure', eq: 0, num: 2, duree: 65, min: '25', ts: 6 }, { type: 'blessure', eq: 0, min: '26', ts: 7 },
      { type: 'tab', s0: 4, s1: 5, ts: 8 }, { type: 'nouveau', ts: 9 },
    ],
    periodes: [],
  });
  assert.deepEqual(l.map((x) => x.texte), [
    '4 AUR · E4 Faute grossière', '4 AUR', '8 BRU · exclusion 10 min', '8 > 14 BRU', '? > ? BRU', '2 AUR · blessure 1:05', 'AUR · blessure', 'Tirs au but 4-5 · BRU',
  ]);
});

test('données : sprints, tirs au but, cardio, et rien d\'inventé quand ils manquent', () => {
  const d = donnees(compteRendu({
    sprints: [{ dist: 20, vmax: 21.4 }, { dist: 32, vmax: 24.1 }, {}], distance: 9876.6, fcMoyenne: 151.4, fcMax: 188,
    tab: { premier: 0, tirs: [{ eq: 0, ok: true }, { eq: 1, ok: false }, { eq: 0, ok: true }] },
  }));
  assert.deepEqual([d.sprints, d.vitesseMax, d.distanceSprints, d.tirsAuBut, d.distance, d.fcMoyenne, d.fcMax, d.cartons], [3, 24.1, 52, [2, 0], 9877, 151, 188, 1]);
  assert.deepEqual(donnees({}), {
    periodes: [], sprints: null, vitesseMax: null, distanceSprints: null, tirsAuBut: null, distance: null, fcMoyenne: null, fcMax: null, cartons: 0, remplacements: 0,
  });
  assert.deepEqual([donnees(compteRendu()).sprints, donnees(compteRendu()).vitesseMax], [0, null]);
});

test('export : toutes les rubriques quand elles existent, aucune ligne vide sinon', () => {
  const m = { date: '2026-01-10T15:00', nom_dom: 'Aurore', equipe_dom: 'AUR', nom_ext: '', equipe_ext: 'BRU', epreuve: 'D1', stade: 'Bel-Air', ressenti: 4, bilan: 'Bon match.' };
  const cr = compteRendu({ sprints: [{ vmax: 20 }], distance: 9000, fcMoyenne: 150, tab: { premier: 1, tirs: [{ eq: 1, ok: true }] } });
  const texte = enMarkdown(m, cr, construireTimeline(cr), [1, 0], {
    debriefs: [{ theme: 'parole', constat: 'Voix posée.', a_travailler: 'Capitaines.' }],
    notes: [{ critere: 'lois', niveau: 4, auteur: 'observateur', raison: 'Net' }, { critere: 'sifflet', niveau: 2, auteur: 'arbitre', raison: '' }],
  });
  for (const attendu of ['# Aurore (AUR) 1-0 BRU', '- Compétition : D1', '- Tirs au but : 0-1', '- Distance de l\'arbitre : 9.00 km', '- Fréquence cardiaque : moyenne 150, max ?', '- Ressenti : Bien',
    '- 60\' CARTON (J) 4 BRU · A6 Comportement antisportif', '### Prise de parole', 'À travailler : Capitaines.', ' : PF (observateur). Net', ' : PA']) assert.ok(texte.includes(attendu), attendu);
  const nu = enMarkdown({ ...m, epreuve: '', stade: '', ressenti: null, bilan: '' }, { equipes: ['AUR', 'BRU'] }, [], [0, 0]);
  assert.equal(nu, '# Aurore (AUR) 0-0 BRU\n\n- Date : 2026-01-10 15:00\n\n## Timeline\n\n');
});

test('tirs au but arrêtés à égalité : aucun vainqueur inventé', () => {
  const textes = [[1, 1], [5, 4], [3, 4]].map(([s0, s1]) => lignes({ journal: [{ type: 'tab', s0, s1, min: 'TAB', ts: debut }] })[0].texte);
  assert.deepEqual(textes.map((t) => t.split(' · ')[1]), ['sans vainqueur', 'AUR', 'BRU']);
});
