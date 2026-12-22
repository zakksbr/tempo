// Tests de l'API : `npm test` (node --test), base SQLite en mémoire.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { aujourdhui, libelles, versLocal } from '../src/dates.js';
import { minuteFin, construireTimeline } from '../src/timeline.js';

let serveur;
let url;

before(async () => {
  const app = creerApp(ouvrirBase(':memory:'));
  await new Promise((ok) => { serveur = app.listen(0, ok); });
  url = `http://localhost:${serveur.address().port}`;
});

after(() => serveur.close());

async function api(chemin, options = {}) {
  const r = await fetch(url + chemin, {
    ...options,
    headers: { 'Content-Type': 'application/json' },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const texte = await r.text();
  return { status: r.status, corps: texte && r.headers.get('content-type')?.includes('json') ? JSON.parse(texte) : texte };
}

// Un match daté de demain, pour qu'il soit « à venir ».
function demain(heure = '15:00') {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  return `${aujourdhui(d)}T${heure}`;
}

const fiche = () => ({
  date: demain(), stade: 'Stade', equipe_dom: 'cub', equipe_ext: 'MORON',
  couleur_dom: 0, couleur_ext: 4, competition: 0, categorie: 1, carton_blanc: true, role: 0, notes: '',
});

test('dates : libellés pour la montre et heure de Paris', () => {
  assert.deepEqual(libelles('2026-12-20T15:00'), { jour: 'dim. 20/12', heure: '15:00' });
  // 20/12/2026 14:00 UTC = 15:00 à Paris (heure d'hiver)
  assert.equal(versLocal(Date.UTC(2026, 11, 20, 14, 0) / 1000), '2026-12-20T15:00');
});

test('création : noms en majuscules, durée selon la catégorie', async () => {
  const r = await api('/api/matchs', { method: 'POST', body: fiche() });
  assert.equal(r.status, 201);
  assert.equal(r.corps.equipe_dom, 'CUB');
  assert.equal(r.corps.duree, 45);
  assert.equal(r.corps.carton_blanc, true);
});

test('création refusée : nom trop long, date invalide', async () => {
  const r = await api('/api/matchs', { method: 'POST', body: { ...fiche(), equipe_dom: 'UN NOM BIEN TROP LONG', date: '20/12' } });
  assert.equal(r.status, 400);
  assert.equal(r.corps.erreurs.length, 2);
});

test('création refusée : abréviation de plus de 6 caractères', async () => {
  const r = await api('/api/matchs', { method: 'POST', body: { ...fiche(), equipe_ext: 'TAILLANAISE' } });
  assert.equal(r.status, 400);
  assert.match(r.corps.erreurs[0], /6 caractères/);
  const ok = await api('/api/matchs', { method: 'POST', body: { ...fiche(), equipe_ext: 'taille' } });
  assert.equal(ok.status, 201);
  assert.equal(ok.corps.equipe_ext, 'TAILLE');
});

test('modification puis suppression d\'un match, compte rendu compris', async () => {
  const cree = await api('/api/matchs', { method: 'POST', body: fiche() });
  const id = cree.corps.id;
  const modifie = await api(`/api/matchs/${id}`, { method: 'PUT', body: { ...fiche(), equipe_dom: 'aur', duree: 40, competition: 2 } });
  assert.equal(modifie.status, 200);
  assert.equal(modifie.corps.equipe_dom, 'AUR');
  assert.equal(modifie.corps.duree, 40);
  const montre = await api('/api/montre/matchs');
  const compact = montre.corps.matchs.find((m) => m.id === id);
  assert.equal(compact.dom, 'AUR');
  assert.equal(compact.duree, 40);
  assert.equal(compact.comp, 2);
  const refuse = await api(`/api/matchs/${id}`, { method: 'PUT', body: { ...fiche(), date: 'demain' } });
  assert.equal(refuse.status, 400);
  const inconnu = await api('/api/matchs/99999', { method: 'PUT', body: fiche() });
  assert.equal(inconnu.status, 404);
  await api('/api/montre/comptes-rendus', { method: 'POST', body: { ...compteRendu(id), debut: 1766500000 } });
  const supprime = await api(`/api/matchs/${id}`, { method: 'DELETE' });
  assert.equal(supprime.status, 204);
  assert.equal((await api(`/api/matchs/${id}`)).status, 404);
  assert.equal((await api(`/api/matchs/${id}/export`)).status, 404);
});

test('compte rendu refusé : incomplet', async () => {
  const r = await api('/api/montre/comptes-rendus', { method: 'POST', body: { equipes: ['A'] } });
  assert.equal(r.status, 400);
});

test('noms complets : gardés par le dashboard, jamais envoyés à la montre', async () => {
  const cree = await api('/api/matchs', { method: 'POST', body: { ...fiche(), equipe_dom: 'aur', nom_dom: ' Pays Aurossais Ent ', nom_ext: 'Taillanaise AS' } });
  const id = cree.corps.id;
  assert.equal(cree.corps.nom_dom, 'Pays Aurossais Ent');
  // modification sans les noms complets : ils restent
  const modifie = await api(`/api/matchs/${id}`, { method: 'PUT', body: fiche() });
  assert.equal(modifie.corps.nom_ext, 'Taillanaise AS');
  const compact = (await api('/api/montre/matchs')).corps.matchs.find((m) => m.id === id);
  assert.equal(compact.dom, 'CUB');
  assert.ok(!JSON.stringify(compact).includes('Taillanaise'));
  await api('/api/montre/comptes-rendus', { method: 'POST', body: { ...compteRendu(id), debut: 1766600000 } });
  const md = await api(`/api/matchs/${id}/export`);
  assert.match(md.corps, /# Pays Aurossais Ent \(CUB\) 1-1 Taillanaise AS \(MORON\)/);
  await api(`/api/matchs/${id}`, { method: 'DELETE' });
});

test('base existante : colonnes ajoutées, matchs conservés', async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const chemin = join(mkdtempSync(join(tmpdir(), 'tempo-')), 'tempo.db');
  const ancienne = ouvrirBase(chemin);
  ancienne.exec('ALTER TABLE matchs DROP COLUMN nom_dom; ALTER TABLE matchs DROP COLUMN nom_ext;');
  ancienne.exec("INSERT INTO matchs (date, equipe_dom, equipe_ext, cree_le, modifie_le) VALUES ('2026-12-20T15:00', 'AUR', 'TAI', 'x', 'x')");
  ancienne.close();
  ouvrirBase(chemin).close();
  const m = ouvrirBase(chemin).prepare('SELECT * FROM matchs').get();
  assert.equal(m.equipe_dom, 'AUR');
  assert.equal(m.nom_dom, '');
});

test('montre : matchs à venir au format compact', async () => {
  await api('/api/matchs', { method: 'POST', body: { ...fiche(), date: '2020-01-01T15:00', equipe_dom: 'ANCIEN' } });
  const r = await api('/api/montre/matchs');
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.corps.matchs));
  assert.ok(r.corps.matchs.every((m) => m.dom !== 'ANCIEN'));
  const m = r.corps.matchs[0];
  assert.equal(m.dom, 'CUB');
  assert.equal(m.heure, '15:00');
  assert.equal(m.blanc, true);
  const etat = await api('/api/montre');
  assert.ok(etat.corps.derniereSynchro);
  assert.ok(etat.corps.matchsCharges.length >= 1);
});

// Compte rendu tel que la montre l'envoie (Rapport.mc).
function compteRendu(matchId) {
  const debut = 1766239200; // 20/12/2026 15:00 à Paris
  return {
    v: 1, matchId, debut, equipes: ['CUB', 'MORON'], couleurs: [0x2F80ED, 0xF2994A],
    categorie: 1, competition: 0, role: 0, duree: 45, cartonBlanc: true,
    periodes: [
      { type: 0, depart: 0, duree: 45, debut, fin: debut + 2830, arrets: 112, ta: 2 },
      { type: 1, depart: 45, duree: 45, debut: debut + 3700, fin: debut + 3700 + 2900, arrets: 204, ta: 4 },
    ],
    journal: [
      { type: 'carton', eq: 0, num: 7, c: 'J', motif: 'A2', min: '12', ts: debut + 680 },
      { type: 'but', eq: 0, num: 9, min: '38', ts: debut + 2230 },
      { type: 'remplacement', eq: 0, num: 7, entrant: 14, min: '45', ts: debut + 3000 },
      { type: 'but', eq: 1, num: 11, min: '52', ts: debut + 4100 },
    ],
    tab: null,
    sprints: [{ debut: debut + 500, duree: 3, dist: 18, vmax: 24 }],
    issue: 'enregistree',
  };
}

test('compte rendu rattaché au match du dashboard, sans doublon au renvoi', async () => {
  const cree = await api('/api/matchs', { method: 'POST', body: fiche() });
  const id = cree.corps.id;
  const r1 = await api('/api/montre/comptes-rendus', { method: 'POST', body: compteRendu(id) });
  assert.equal(r1.status, 201);
  assert.equal(r1.corps.id, id);
  const r2 = await api('/api/montre/comptes-rendus', { method: 'POST', body: compteRendu(id) });
  assert.equal(r2.corps.deja, true);

  const detail = await api(`/api/matchs/${id}`);
  assert.deepEqual(detail.corps.score, [1, 1]);
  const t = detail.corps.compteRendu.timeline;
  assert.equal(t[0].min, "12'");
  assert.equal(t[0].type, 'carton');
  assert.equal(t[1].texte, '9 CUB · 1-0');
  // fin de la 1re période à 47:10 -> 45+3, avant le changement noté à 45'
  assert.equal(t[2].type, 'fin');
  assert.equal(t[2].min, '45+3');
  assert.equal(t[3].texte, '7 > 14 CUB');
  assert.equal(detail.corps.compteRendu.donnees.sprints, 1);

  // un match terminé ne part plus vers la montre
  const montre = await api('/api/montre/matchs');
  assert.ok(montre.corps.matchs.every((m) => m.id !== id));

  const md = await api(`/api/matchs/${id}/export`);
  assert.match(md.corps, /# CUB 1-1 MORON/);
});

test('notes d\'après-match et ressenti : enregistrés, gardés à la modification, exportés', async () => {
  const id = (await api('/api/matchs', { method: 'POST', body: fiche() })).corps.id;
  await api('/api/montre/comptes-rendus', { method: 'POST', body: { ...compteRendu(id), debut: 1766250000 } });
  const r = await api(`/api/matchs/${id}/bilan`, { method: 'PUT', body: { bilan: ' Trop dans l\'axe. ', ressenti: 4 } });
  assert.equal(r.status, 200);
  assert.equal(r.corps.bilan, 'Trop dans l\'axe.');
  assert.equal(r.corps.ressenti, 4);

  const modifie = await api(`/api/matchs/${id}`, { method: 'PUT', body: { ...fiche(), stade: 'Autre stade' } });
  assert.equal(modifie.corps.bilan, 'Trop dans l\'axe.');
  assert.equal(modifie.corps.ressenti, 4);

  const md = await api(`/api/matchs/${id}/export`);
  assert.match(md.corps, /Ressenti : Bien/);
  assert.match(md.corps, /Trop dans l'axe/);
});

test('ressenti : facultatif, refusé hors de l\'échelle', async () => {
  const id = (await api('/api/matchs', { method: 'POST', body: fiche() })).corps.id;
  const sans = await api(`/api/matchs/${id}/bilan`, { method: 'PUT', body: { bilan: 'x', ressenti: null } });
  assert.equal(sans.corps.ressenti, null);
  assert.equal((await api(`/api/matchs/${id}/bilan`, { method: 'PUT', body: { ressenti: 6 } })).status, 400);
  assert.equal((await api('/api/matchs/99999/bilan', { method: 'PUT', body: {} })).status, 404);
});

test('compte rendu d\'un match créé sur la montre : le match est créé', async () => {
  const r = await api('/api/montre/comptes-rendus', { method: 'POST', body: { ...compteRendu(null), debut: 1766300000 } });
  assert.equal(r.status, 201);
  const detail = await api(`/api/matchs/${r.corps.id}`);
  assert.equal(detail.corps.match.equipe_ext, 'MORON');
  assert.equal(detail.corps.match.couleur_ext, 4);
});

test('compte rendu reconstitué : sans arrêts, avec distance et cardio', async () => {
  const cr = { ...compteRendu(null), debut: 1766400000, stade: 'Stade 6', distance: 9012.4, fcMoyenne: 141.6, fcMax: 188 };
  cr.periodes = cr.periodes.map((p) => ({ ...p, arrets: null, ta: null }));
  const r = await api('/api/montre/comptes-rendus', { method: 'POST', body: cr });
  const detail = await api(`/api/matchs/${r.corps.id}`);
  assert.equal(detail.corps.match.stade, 'Stade 6');
  const fin = detail.corps.compteRendu.timeline.find((l) => l.type === 'fin');
  assert.equal(fin.texte, '1re mi-temps');
  const d = detail.corps.compteRendu.donnees;
  assert.equal(d.distance, 9012);
  assert.equal(d.fcMoyenne, 142);
  assert.equal(d.periodes[0].arrets, null);
});

test('score saisi à la main : remplace celui de la timeline, qui ne suit plus le score', async () => {
  const cree = await api('/api/matchs', { method: 'POST', body: { ...fiche(), epreuve: 'U19, poule B', indemnite: '64,70' } });
  const id = cree.corps.id;
  assert.equal(cree.corps.indemnite, 64.7);
  await api('/api/montre/comptes-rendus', { method: 'POST', body: { ...compteRendu(id), debut: 1766270000 } });
  const but = async () => (await api(`/api/matchs/${id}`)).corps.compteRendu.timeline.find((l) => l.type === 'but');
  assert.equal((await but()).score, '1-0');

  await api(`/api/matchs/${id}`, { method: 'PUT', body: { ...fiche(), score_dom: 6, score_ext: 1 } });
  const detail = await api(`/api/matchs/${id}`);
  assert.deepEqual(detail.corps.score, [6, 1]);
  assert.equal(detail.corps.match.epreuve, 'U19, poule B');
  assert.equal((await but()).score, undefined);
  assert.match((await api(`/api/matchs/${id}/export`)).corps, /# CUB 6-1 MORON/);

  assert.equal((await api(`/api/matchs/${id}`, { method: 'PUT', body: { ...fiche(), score_dom: 2, score_ext: null } })).status, 400);
});

test('match reconstitué : numéros, motifs et fins de période inconnus', () => {
  const lignes = construireTimeline({
    reconstitue: true, equipes: ['A', 'B'],
    periodes: [{ type: 0, depart: 0, duree: 45, debut: 0, fin: 2900, finConnue: false }],
    journal: [{ type: 'but', eq: 0, num: null, min: '3', ts: 180 }, { type: 'carton', eq: 1, num: 5, c: 'J', motif: null, min: '9', ts: 540 }],
  });
  assert.deepEqual(lignes.map((l) => l.min), ["3'", "9'", '']);
  assert.equal(lignes[0].texte, 'A · 1-0');
  assert.equal(lignes[1].texte, '5 B');
  assert.equal(lignes[2].score, '1-0');
});

test('timeline : minute de fin de période', () => {
  assert.equal(minuteFin({ depart: 0, duree: 45, debut: 0, fin: 2700 }), '45+1');
  assert.equal(minuteFin({ depart: 45, duree: 45, debut: 0, fin: 2000 }), '79');
  assert.deepEqual(construireTimeline({ equipes: ['A', 'B'], journal: [], periodes: [] }), []);
});

test('sauvegarde : copie cohérente de la base', async () => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { sauvegarder } = await import('../src/sauvegarde.js');
  const dossier = mkdtempSync(join(tmpdir(), 'tempo-'));
  const db = ouvrirBase(join(dossier, 'tempo.db'));
  db.prepare("INSERT INTO echanges (date, type) VALUES ('x', 'matchs')").run();
  sauvegarder(join(dossier, 'tempo.db'), join(dossier, 'sauvegarde', 'tempo.db'));
  const copie = ouvrirBase(join(dossier, 'sauvegarde', 'tempo.db'));
  assert.equal(copie.prepare('SELECT COUNT(*) AS n FROM echanges').get().n, 1);
});
