// Mêmes listes sur le site, le serveur, l'appli iPhone et la montre : chacun a la sienne, elles doivent rester égales.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import * as web from '../src/regles.js';
import * as serveur from '../../server/src/regles.js';

const lire = (chemin) => readFileSync(join(process.cwd(), '..', chemin), 'utf8');

test('site et serveur', () => {
  for (const nom of ['PALETTE', 'MOTIFS', 'RESSENTIS', 'THEMES']) expect(web[nom], nom).toEqual(serveur[nom]);
  expect(web.CRITERES).toEqual(serveur.CRITERES.map(({ cle, theme, nom }) => ({ cle, theme, nom })));
  expect(web.NIVEAUX.map(({ code, nom }) => ({ code, nom }))).toEqual(serveur.NIVEAUX);
  expect([0, 1, 2, 3].map(web.dureeParDefaut)).toEqual([0, 1, 2, 3].map(serveur.dureeParDefaut));
});

test('appli iPhone', () => {
  const swift = lire('ios/TempoKit/Sources/TempoKit/Regles.swift');
  for (const texte of [...web.PALETTE, ...Object.values(web.MOTIFS), ...web.RESSENTIS, ...web.CATEGORIES, ...web.ROLES, ...web.THEMES.map((t) => t.nom), ...web.CRITERES.map((c) => c.nom), ...web.NIVEAUX.map((n) => n.nom)]) {
    expect(swift.includes(`"${texte}"`), texte).toBe(true);
  }
  for (const code of Object.keys(web.MOTIFS)) expect(swift.includes(`"${code}"`), code).toBe(true);
});

test('montre', () => {
  const motifs = lire('watch/source/modele/Motifs.mc');
  for (const code of Object.keys(web.MOTIFS)) expect(motifs.includes(`"${code}"`), code).toBe(true);
  const couleurs = lire('watch/source/outils/Couleurs.mc').toUpperCase();
  for (const hex of web.PALETTE) expect(couleurs.includes(hex.replace('#', '0X')), hex).toBe(true);
});
