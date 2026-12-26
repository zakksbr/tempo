// Tests du calcul GPS et de l'API des données physiques, sur un tracé fabriqué :
// 50 minutes vers le nord à 2 m/s, avec un sprint de 10 s à 6 m/s.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { lireTrace, metresAuDessus, surTerrain, terrainEstime } from '../src/gps.js';

const DEBUT = Date.UTC(2026, 11, 12, 14, 0, 0) / 1000; // 15:00:00 à Paris
const DUREE = 3000;

function trace() {
  const points = [];
  let d = 0;
  for (let s = 0; s <= DUREE; s += 2) {
    const v = s >= 600 && s < 610 ? 6 : 2;
    // aller-retour nord-sud de 90 m : le terrain est orienté nord-sud
    const y = 45 * Math.sin(s / 30);
    points.push({ s, v, d, lat: 45 + y / 111195, lon: -0.4 + (10 * Math.cos(s / 30)) / 78626 });
    d += v * 2;
  }
  return points;
}

const heure = (s) => new Date((DEBUT + s) * 1000).toISOString();

const tcx = () => `<?xml version="1.0"?><Activities><Lap StartTime="${heure(0)}"><Track>${trace().map((p) => `
  <Trackpoint><Time>${heure(p.s)}</Time><Position><LatitudeDegrees>${p.lat}</LatitudeDegrees><LongitudeDegrees>${p.lon}</LongitudeDegrees></Position>
  <DistanceMeters>${p.d}</DistanceMeters><HeartRateBpm><Value>${140 + (p.s % 20)}</Value></HeartRateBpm>
  <Extensions><ns3:TPX><ns3:Speed>${p.v}</ns3:Speed></ns3:TPX></Extensions></Trackpoint>`).join('')}</Track></Lap></Activities>`;

const gpx = () => `<gpx><trk><trkseg>${trace().map((p) => `<trkpt lat="${p.lat}" lon="${p.lon}"><time>${heure(p.s)}</time>
  <extensions><ns3:hr>150</ns3:hr></extensions></trkpt>`).join('')}</trkseg></trk></gpx>`;

let serveur;
let url;

before(async () => {
  const app = creerApp(ouvrirBase(':memory:'));
  await new Promise((ok) => { serveur = app.listen(0, ok); });
  url = `http://localhost:${serveur.address().port}`;
});

after(() => serveur.close());

async function api(methode, chemin, corps) {
  const texte = typeof corps === 'string';
  const r = await fetch(url + chemin, {
    method: methode, headers: { 'Content-Type': texte ? 'application/xml' : 'application/json' }, body: texte ? corps : corps && JSON.stringify(corps),
  });
  const reponse = await r.text();
  return { status: r.status, corps: reponse ? JSON.parse(reponse) : null };
}

async function nouveauMatch() {
  const r = await api('POST', '/api/matchs', { date: '2026-12-12T15:00', equipe_dom: 'LYS', equipe_ext: 'ROC' });
  return r.corps.id;
}

test('lecture : TCX et GPX, vitesse déduite des positions si elle manque', () => {
  const t = lireTrace(tcx());
  assert.equal(t.points.length, 1501);
  assert.deepEqual(t.tours, [DEBUT]);
  assert.equal(t.points[301].v, 6);
  const g = lireTrace(gpx());
  assert.equal(g.points.length, 1501);
  assert.ok(g.points[10].v > 0);
  assert.equal(lireTrace('<html>rien</html>'), null);
});

test('mètres au-dessus d\'un seuil : vitesse interpolée entre deux points', () => {
  const p = (t, v) => ({ t, v });
  assert.equal(metresAuDessus(p(0, 6), p(2, 6), 5), 12);
  assert.equal(metresAuDessus(p(0, 2), p(2, 3), 5), 0);
  assert.equal(metresAuDessus(p(0, 4), p(2, 6), 5), 5.5); // une seconde de 5 à 6 m/s
});

test('terrain : estimé nord-sud, le rond central tombe au milieu', () => {
  const positions = Array.from({ length: 400 }, (_, i) => ({ x: 20 * Math.cos(i / 7), y: 45 * Math.sin(i / 7) }));
  const t = terrainEstime(positions);
  assert.equal(t.angle, 90);
  const [long, travers] = surTerrain(t, { x: t.x, y: t.y });
  assert.equal(Math.round(long), 53);
  assert.equal(Math.round(travers), 34);
});

test('fichier envoyé : distance, sprint, cardio et tranches de 5 minutes', async () => {
  const id = await nouveauMatch();
  assert.equal((await api('GET', `/api/matchs/${id}/physique`)).corps, null);
  const { status, corps } = await api('PUT', `/api/matchs/${id}/trace?nom=match.tcx`, tcx());
  assert.equal(status, 200);
  assert.equal(corps.fichier, 'match.tcx');
  assert.deepEqual(corps.periodes, [{ debut: '15:00:00', fin: '15:50:00' }]);
  assert.equal(corps.total.distance, 6040);
  assert.equal(corps.courses.length, 1);
  assert.equal(corps.courses[0].minute, 10);
  assert.equal(corps.courses[0].vitesse, 21.6);
  assert.equal(corps.total.fcMax, 158);
  assert.ok(corps.total.hauteIntensite > 48 && corps.total.hauteIntensite < 62);
  assert.equal(corps.tranches.length, 10);
  assert.ok(corps.tranches[2].metres > 0 || corps.tranches[1].metres > 0);
  assert.equal(corps.terrain.angle, 90);
});

test('réglages : heures corrigées, terrain déplacé, valeurs impossibles refusées', async () => {
  const id = await nouveauMatch();
  await api('PUT', `/api/matchs/${id}/trace`, tcx());
  const chemin = `/api/matchs/${id}/trace/reglages`;
  const r = await api('PUT', chemin, { periodes: [{ debut: '15:00:00', fin: '15:20:00' }, { debut: '15:30:00', fin: '15:50:00' }] });
  assert.equal(r.corps.parPeriode.length, 2);
  assert.equal(r.corps.parPeriode[1].distance, 2400);
  const terrain = { x: 0, y: 0, angle: 80, longueur: 100, largeur: 60 };
  assert.deepEqual((await api('PUT', chemin, { terrain })).corps.terrain, terrain);
  assert.equal((await api('GET', `/api/matchs/${id}/physique`)).corps.parPeriode.length, 2);
  assert.equal((await api('PUT', chemin, { terrain: null })).corps.terrainEstime, true);

  assert.equal((await api('PUT', chemin, { periodes: [{ debut: '15:20:00', fin: '15:10:00' }] })).status, 400);
  assert.equal((await api('PUT', chemin, { periodes: [{ debut: '18:00:00', fin: '18:40:00' }] })).status, 400);
  assert.equal((await api('PUT', chemin, { terrain: { ...terrain, longueur: 5 } })).status, 400);
});

test('position de l\'arbitre sur un carton noté par la montre', async () => {
  const id = await nouveauMatch();
  const periodes = [{ type: 0, depart: 0, duree: 45, debut: DEBUT, fin: DEBUT + 2800, arrets: 30, ta: 1 }];
  const journal = [{ type: 'carton', eq: 1, num: 4, c: 'J', motif: 'A6', min: '9', ts: DEBUT + 500 }];
  await api('POST', '/api/montre/comptes-rendus', { matchId: id, debut: DEBUT, equipes: ['LYS', 'ROC'], periodes, journal });
  const { corps } = await api('PUT', `/api/matchs/${id}/trace`, tcx());
  assert.deepEqual(corps.periodes, [{ debut: '15:00:00', fin: '15:46:40' }]);
  assert.equal(corps.evenements.length, 1);
  assert.equal(corps.evenements[0].place.length, 2);
});

test('fichier coupé au coup d\'envoi : refusé, et sans effet s\'il était déjà là', async () => {
  const id = await nouveauMatch();
  await api('PUT', `/api/matchs/${id}/trace`, tcx());
  const debut = DEBUT + DUREE - 1; // un seul point après le coup d'envoi
  const periodes = [{ type: 0, depart: 0, duree: 45, debut, fin: debut + 2700, arrets: 0, ta: 0 }];
  await api('POST', '/api/montre/comptes-rendus', { matchId: id, debut, equipes: ['LYS', 'ROC'], periodes, journal: [] });
  assert.deepEqual(await api('GET', `/api/matchs/${id}/physique`), { status: 200, corps: null });
  const r = await api('PUT', `/api/matchs/${id}/trace`, tcx());
  assert.equal(r.status, 400);
  assert.match(r.corps.erreur, /pendant le match/);
});

test('fichier refusé, retiré, ou match inconnu', async () => {
  const id = await nouveauMatch();
  assert.equal((await api('PUT', `/api/matchs/${id}/trace`, 'pas un tracé')).status, 400);
  assert.equal((await api('PUT', '/api/matchs/9999/trace', tcx())).status, 404);
  assert.equal((await api('PUT', `/api/matchs/${id}/trace/reglages`, { terrain: null })).status, 404);
  await api('PUT', `/api/matchs/${id}/trace`, gpx());
  assert.equal((await api('DELETE', `/api/matchs/${id}/trace`)).status, 204);
  assert.equal((await api('GET', `/api/matchs/${id}/physique`)).corps, null);
});
