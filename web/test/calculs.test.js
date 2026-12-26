// Calculs sans affichage : dates, quiz, recherche, terrain, listes.
import { afterEach, describe, expect, test, vi } from 'vitest';
import { accord } from '../src/nombres.js';
import { chercher, lireEtape, motTrouve } from '../src/fiches.js';
import { bilanFautes, composer, parTheme, preparer } from '../src/quiz.js';
import { dansCombien, dateLongue, depuis, heure, horodatageCourt, jourCourt, joursAvant, nomDom, nomExt } from '../src/regles.js';
import { deplacer, directionDroite, surTerrain } from '../src/terrain.js';
import { dessinerHeatmap } from '../src/heatmap.js';

afterEach(() => { vi.useRealTimers(); });
const aLHeure = (...date) => { vi.useFakeTimers(); vi.setSystemTime(new Date(...date)); };

test('accord : pluriel à partir de deux', () => {
  expect([0, 1, 2].map((n) => accord(n, 'action'))).toEqual(['0 action', '1 action', '2 actions']);
});

describe('dates', () => {
  test('libellés courts et longs, minuit pour une heure inconnue', () => {
    expect(jourCourt('2026-12-20T15:00')).toBe('dim. 20 déc.');
    expect(dateLongue('2026-08-01T09:05')).toBe('Samedi 1 août à 09:05');
    expect(dateLongue('2026-08-01T00:00')).toBe('Samedi 1 août');
    expect([heure('2026-08-01T00:00'), heure('2026-08-01T15:30')]).toEqual([null, '15:30']);
  });

  test('jours restants : comptés de minuit à minuit, changement d\'heure compris', () => {
    aLHeure(2026, 2, 28, 23, 59);
    expect(joursAvant('2026-03-29T15:00')).toBe(1);
    expect(joursAvant('2026-03-30T00:00')).toBe(2);
    expect(joursAvant('2026-03-28T08:00')).toBe(0);
    expect(joursAvant('2026-03-27T15:00')).toBe(-1);
    aLHeure(2026, 11, 31, 1, 0);
    expect(joursAvant('2027-01-01T15:00')).toBe(1);
  });

  test('dans combien de temps', () => {
    aLHeure(2026, 11, 26, 12, 0);
    expect(['2026-12-25T15:00', '2026-12-26T15:00', '2026-12-27T15:00', '2027-01-11T15:00'].map(dansCombien)).toEqual(['aujourd\'hui', 'aujourd\'hui', 'demain', 'dans 16 jours']);
  });

  test('temps écoulé et dernier échange', () => {
    aLHeure(2026, 11, 26, 12, 0, 0);
    const ilYA = (s) => new Date(Date.now() - s * 1000).toISOString();
    expect([ilYA(0), ilYA(59), ilYA(60), ilYA(187), ilYA(-30)].map(depuis)).toEqual(['0 s', '59 s', '1 min 00', '3 min 07', '0 s']);
    expect(horodatageCourt(null)).toBe('jamais');
    expect(horodatageCourt(new Date(2026, 0, 5, 8, 3).toISOString())).toBe('05/01 à 08:03');
  });

  test('nom complet, ou abréviation d\'un match créé sur la montre', () => {
    const m = { nom_dom: '', equipe_dom: 'LIL', nom_ext: 'AS Rochebrune', equipe_ext: 'ROC' };
    expect([nomDom(m), nomExt(m)]).toEqual(['LIL', 'AS Rochebrune']);
  });
});

describe('quiz', () => {
  const question = (id, reste = {}) => ({ id, theme: 'Hors-jeu', choix: ['bon', 'a', 'b'], juste: null, le: null, ...reste });
  const liste = (n, reste, debut = 0) => Array.from({ length: n }, (_, i) => question(debut + i, reste));

  test('série : une moitié de ratées au plus s\'il reste du nouveau', () => {
    for (let essai = 0; essai < 30; essai += 1) {
      const serie = composer([...liste(8, { juste: false }), ...liste(20, {}, 100)]);
      expect(serie).toHaveLength(10);
      expect(serie.filter((q) => q.juste === false)).toHaveLength(5);
      expect(new Set(serie.map((q) => q.id)).size).toBe(10);
    }
  });

  test('série : que des ratées s\'il n\'y a rien d\'autre, plus courte s\'il manque des questions', () => {
    expect(composer(liste(12, { juste: false }))).toHaveLength(10);
    expect(composer(liste(3))).toHaveLength(3);
    expect(composer([])).toEqual([]);
  });

  test('réussies : les plus anciennes reviennent d\'abord', () => {
    const vues = ['2026-12-03', '2026-12-01', '2026-12-02'].map((le, id) => question(id, { juste: true, le }));
    expect(composer(vues, 2).map((q) => q.id).sort()).toEqual([1, 2]);
  });

  test('bonne réponse : retenue avant le mélange, questions reçues intactes', () => {
    const q = Object.freeze(question(1, { choix: Object.freeze(['bon', 'a', 'b', 'c']) }));
    for (let i = 0; i < 20; i += 1) {
      const [p] = preparer([q]);
      expect(p.bonne).toBe('bon');
      expect([...p.choix].sort()).toEqual(['a', 'b', 'bon', 'c']);
    }
    expect(preparer([question(2, { choix: [] })])[0].bonne).toBeUndefined();
  });

  const SANCTIONS = ['Je laisse jouer', 'Pénalty', 'Pénalty et jaune', 'Pénalty et rouge', 'Simulation : coup franc indirect et jaune'];
  const faute = (bonne, choisi) => question(1, { formation: true, choix: [bonne, ...SANCTIONS.filter((c) => c !== bonne)], choisi: choisi ?? '', juste: choisi ? choisi === bonne : null });

  test('fautes : sanctions toujours dans le même ordre', () => {
    for (const bonne of SANCTIONS) expect(preparer([faute(bonne)])[0].choix).toEqual(SANCTIONS);
  });

  test('bilan : manquées, sifflées à tort, sanctions à revoir', () => {
    expect(bilanFautes([
      faute('Pénalty', 'Je laisse jouer'), faute('Pénalty', SANCTIONS[4]), faute('Je laisse jouer', 'Pénalty et jaune'), faute(SANCTIONS[4], 'Pénalty'),
      faute('Pénalty et rouge', 'Pénalty et jaune'), faute('Pénalty', 'Pénalty'), faute('Pénalty'),
    ])).toEqual({ jugees: 6, manquees: 2, aTort: 2, sanctions: 1 });
    expect(bilanFautes([])).toEqual({ jugees: 0, manquees: 0, aTort: 0, sanctions: 0 });
    // réponse d'avant l'ajout du choix : comptée, sans être classée
    expect(bilanFautes([{ ...faute('Pénalty'), juste: false }])).toEqual({ jugees: 1, manquees: 0, aTort: 0, sanctions: 0 });
  });

  test('par thème : dans l\'ordre d\'arrivée', () => {
    expect(parTheme([question(1, { juste: true }), question(2, { theme: 'Main' }), question(3, { juste: false })]).map((t) => [t.nom, t.questions.length, t.vues, t.justes]))
      .toEqual([['Hors-jeu', 2, 2, 1], ['Main', 1, 0, 0]]);
  });
});

describe('fiches', () => {
  const blesse = { titre: 'Joueur blessé', texte: 'Arrêter si la **blessure** est sérieuse.\n\n| Cas | Reprise |\n| --- | --- |\n| Gardien blessé | Balle à terre |\n| Saignement | — |' };
  const main = { titre: 'La main', texte: '- Main délibérée : coup franc\n- Voir [la circulaire](https://a.fr/b.pdf)' };

  test('recherche : sans accents, par début de mot, tous les mots exigés', () => {
    expect(chercher([main, blesse], 'BLESSE').map((r) => r.fiche.titre)).toEqual(['Joueur blessé']);
    expect(chercher([main, blesse], 'blessé')[0].extraits).toEqual(['Gardien blessé : Balle à terre', 'Arrêter si la blessure est sérieuse.']);
    expect(chercher([main, blesse], 'main blessé')).toEqual([]);
    expect(chercher([main, blesse], '  ')).toEqual([]);
    expect(chercher([main, blesse], '.*(')).toEqual([]);
  });

  test('extraits : ni titres de colonnes, ni adresse des liens', () => {
    expect(chercher([blesse], 'reprise')[0].extraits).toEqual([]);
    expect(chercher([main], 'circulaire')[0].extraits).toEqual(['Voir la circulaire']);
    expect([motTrouve('blessure,', 'blessé'), motTrouve('banc', 'blessé'), motTrouve(' ', 'x')]).toEqual([true, false, false]);
  });

  test('déroulé : heures d\'après le coup d\'envoi, sinon le repère', () => {
    expect(lireEtape('- H − 1 h 15 : Arrivée : vestiaire', '15:00')).toEqual({ quand: '13:45', quoi: 'Arrivée : vestiaire' });
    expect(lireEtape('H - 45 : Consignes', '00:30').quand).toBe('23:45');
    expect(lireEtape('H − 2 h : Départ', '15:00').quand).toBe('13:00');
    expect(lireEtape('H − 45 : Consignes', null).quand).toBe('H − 45');
    expect(lireEtape('Mi-temps : boire', '15:00')).toEqual({ quand: 'Mi-temps', quoi: 'boire' });
    expect(lireEtape('Saluer', '15:00')).toEqual({ quand: '', quoi: 'Saluer' });
  });
});

describe('terrain', () => {
  const terrain = { x: 10, y: -5, angle: 30, longueur: 100, largeur: 60 };
  const proche = (a, b) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));

  test('centre, puis déplacement vers la droite et vers le haut du dessin', () => {
    proche(surTerrain(terrain, 10, -5), [50, 30]);
    const bouge = deplacer(terrain, 8, 3);
    proche(surTerrain(bouge, 10, -5), [42, 33]);
    proche(surTerrain(terrain, bouge.x, bouge.y), [58, 27]);
  });

  test('direction de la droite du dessin, angles négatifs compris', () => {
    expect([0, 44, 90, 180, 270, 338, 360, -90, 725].map((angle) => directionDroite({ angle }))).toEqual(['est', 'nord-est', 'nord', 'ouest', 'sud', 'est', 'est', 'sud', 'est']);
  });

  test('heatmap : plus chaude là où l\'arbitre est resté, vide ailleurs', () => {
    let image;
    const canvas = { getContext: () => ({ createImageData: (l, h) => ({ data: new Uint8ClampedArray(l * h * 4) }), putImageData: (i) => { image = i; } }) };
    const plat = { x: 0, y: 0, angle: 0, longueur: 60, largeur: 40 };
    dessinerHeatmap(canvas, [...Array.from({ length: 50 }, () => [-15, 0, 2, 0]), [500, 500, 6, 0]], plat);
    const opacite = (long, travers) => image.data[(travers * 4 * canvas.width + long * 4) * 4 + 3];
    expect([canvas.width, canvas.height]).toEqual([240, 160]);
    expect(opacite(15, 20)).toBeGreaterThan(200);
    expect(opacite(50, 5)).toBe(0);
    dessinerHeatmap(canvas, [], plat);
    expect(image.data.every((v, i) => i % 4 !== 3 || v === 0)).toBe(true);
  });
});
