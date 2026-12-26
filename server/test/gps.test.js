// Lecture des fichiers Garmin et calculs : fichiers incomplets, trous, périodes et terrain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyser, lireTrace, metresAuDessus, periodesParDefaut, placeA, surTerrain, terrainEstime } from '../src/gps.js';

const T0 = 1_768_053_600;
const iso = (t) => new Date(t * 1000).toISOString();
const trkpt = (t, lat, lon, reste = '') => `<trkpt lat="${lat}" lon="${lon}"><time>${iso(t)}</time>${reste}</trkpt>`;
const gpx = (...points) => `<gpx><trkseg>${points.join('')}</trkseg></gpx>`;
// `v` m/s vers l'est, un point par seconde
const ligneDroite = (n, v, debut = T0) => Array.from({ length: n }, (_, i) => ({ t: debut + i, lat: 44.8, lon: -0.5 + (i * v) / (111_195 * Math.cos((44.8 * Math.PI) / 180)), fc: 140 + (i % 3), v, d: i * v }));

test('fichier vide, sans position ou avec un seul point : rien à lire', () => {
  assert.equal(lireTrace(''), null);
  assert.equal(lireTrace(gpx(trkpt(T0, 44.8, -0.5))), null);
  assert.equal(lireTrace(gpx(trkpt(T0, 'x', -0.5), trkpt(T0 + 1, 44.8, 'y'))), null);
  assert.equal(lireTrace('<Trackpoint><Time>2026-01-10T14:00:00Z</Time></Trackpoint>'.repeat(3)), null);
});

test('points abîmés écartés, points en désordre remis dans l\'ordre', () => {
  const { points } = lireTrace(gpx(trkpt(T0 + 2, 44.8001, -0.5), trkpt(T0, 44.8, -0.5), '<trkpt lat="44.8" lon="-0.5"><time>hier</time></trkpt>', '<trkpt lon="1"></trkpt>'));
  assert.deepEqual(points.map((p) => p.t), [T0, T0 + 2]);
  assert.ok(Math.abs(points[1].d - 11.12) < 0.05);
  assert.ok(Math.abs(points[1].v - 5.56) < 0.05);
});

test('deux points au même instant : vitesse nulle, pas infinie', () => {
  const { points } = lireTrace(gpx(trkpt(T0, 44.8, -0.5), trkpt(T0, 44.9, -0.5)));
  assert.equal(points[1].v, 0);
});

test('cardio lu avec ou sans préfixe', () => {
  const { points } = lireTrace(gpx(trkpt(T0, 44.8, -0.5, '<gpxtpx:hr>151</gpxtpx:hr>'), trkpt(T0 + 1, 44.8, -0.5, '<hr>152</hr>'), trkpt(T0 + 2, 44.8, -0.5)));
  assert.deepEqual(points.map((p) => p.fc), [151, 152, null]);
});

test('périodes : celles de la montre d\'abord, limitées à l\'enregistrement', () => {
  const points = ligneDroite(6000, 1);
  const cr = { periodes: [{ debut: T0 - 60, fin: T0 + 2700 }, { debut: T0 + 3600, fin: null }, { debut: T0 + 90_000, fin: T0 + 92_000 }] };
  assert.deepEqual(periodesParDefaut(cr, [], points), [{ debut: T0, fin: T0 + 2700 }]);
});

test('périodes : sinon les longs tours du fichier, sinon tout l\'enregistrement', () => {
  const points = ligneDroite(6000, 1);
  assert.deepEqual(periodesParDefaut(null, [T0, T0 + 2700, T0 + 3300], points), [{ debut: T0, fin: T0 + 2700 }, { debut: T0 + 3300, fin: T0 + 5999 }]);
  assert.deepEqual(periodesParDefaut({}, [NaN], points), [{ debut: T0, fin: T0 + 5999 }]);
});

test('mètres au-dessus d\'un seuil : jamais plus que la distance, nuls sans durée', () => {
  const p = (t, v) => ({ t, v });
  assert.equal(metresAuDessus(p(0, 6), p(0, 6), 5), 0);
  assert.equal(metresAuDessus(p(0, 5), p(2, 5), 5), 10);
  assert.equal(metresAuDessus(p(0, 4), p(2, 4), 5), 0);
  for (const [a, b] of [[4, 6], [6, 4], [0, 9]]) {
    const m = metresAuDessus(p(0, a), p(1, b), 5);
    assert.ok(m > 0 && m < (a + b) / 2, `${a} ${b} ${m}`);
  }
  assert.equal(metresAuDessus(p(0, 4), p(1, 6), 5), metresAuDessus(p(0, 6), p(1, 4), 5));
});

test('terrain : la longueur suit le sens des positions, un petit terrain garde ses dimensions', () => {
  const nuage = (long, large, angle) => Array.from({ length: 400 }, (_, i) => {
    const [a, b] = [(((i * 37) % 101) / 100 - 0.5) * long, (((i * 53) % 103) / 102 - 0.5) * large];
    const r = (angle * Math.PI) / 180;
    return { x: 5 + a * Math.cos(r) - b * Math.sin(r), y: -3 + a * Math.sin(r) + b * Math.cos(r) };
  });
  for (const angle of [0, 30, 90, 150]) {
    const t = terrainEstime(nuage(95, 50, angle));
    assert.ok(Math.abs(t.angle - angle) <= 10, `${t.angle} pour ${angle}`);
    assert.deepEqual([t.longueur, t.largeur], [105, 68]);
    assert.ok(Math.hypot(t.x - 5, t.y + 3) < 3);
  }
  assert.ok(terrainEstime(nuage(50, 30, 0)).longueur < 65);
});

test('coin du terrain et rond central, quel que soit l\'angle', () => {
  const terrain = { x: 10, y: 20, angle: 90, longueur: 100, largeur: 60 };
  assert.deepEqual(surTerrain(terrain, { x: 10, y: 20 }).map(Math.round), [50, 30]);
  assert.deepEqual(surTerrain(terrain, { x: 10, y: 70 }).map(Math.round), [100, 30]);
});

test('analyse : une période sans point est ignorée, les minutes suivent la durée réglée', () => {
  const points = [...ligneDroite(120, 5), ...ligneDroite(400, 2, T0 + 3600)];
  const periodes = [{ debut: T0, fin: T0 + 119 }, { debut: T0 + 1000, fin: T0 + 1100 }, { debut: T0 + 3600, fin: T0 + 3999 }];
  const a = analyser({ points, periodes, terrain: null, minutesParPeriode: 40 });
  assert.equal(a.parPeriode.length, 2);
  assert.deepEqual([a.total.distance, a.total.courses, a.total.vitesseMax, a.total.hauteIntensite], [595 + 798, 1, 18, 595]);
  assert.deepEqual([a.courses[0].periode, a.courses[0].minute], [0, 1]);
  assert.deepEqual(a.tranches.map((t) => [t.periode, t.minute]), [[0, 0], [2, 80], [2, 85]]);
  assert.equal(a.positions.length, 520);
  assert.equal(analyser({ points, periodes: [periodes[1]], terrain: null, minutesParPeriode: 40 }), null);
});

test('trou dans l\'enregistrement : il ne compte pas comme du temps passé sur place', () => {
  const points = [...ligneDroite(10, 1), ...ligneDroite(10, 1, T0 + 600)];
  const a = analyser({ points, periodes: [{ debut: T0, fin: T0 + 700 }], terrain: null, minutesParPeriode: 45 });
  assert.equal(Math.max(...a.positions.map((p) => p[2])), 6);
});

test('position à un instant : à 15 secondes près, sinon inconnue', () => {
  const points = ligneDroite(10, 1);
  assert.deepEqual(placeA(points, T0), [0, 0]);
  assert.ok(placeA(points, T0 + 24));
  assert.equal(placeA(points, T0 + 25), null);
});
