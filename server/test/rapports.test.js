// Rapports, et Qwen qui remplace Claude : faux Ollama, faux Claude, API réelle.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { creerRedacteur } from '../src/redacteur.js';
import { lireJson, nombresInconnus } from '../src/consignes.js';
import { choisir } from '../src/memoire.js';

const DEBUT = 1_790_000_000;
let ollama;
let serveur;
let url;
let recues = [];
let repondre; // Qwen : (demande) -> texte, ou { statut, error }
const enPanne = async () => { throw new Error('limite atteinte'); };
let claude = enPanne;

before(async () => {
  ollama = createServer(async (req, res) => {
    let corps = '';
    for await (const m of req) corps += m;
    const demande = JSON.parse(corps);
    recues.push(demande);
    const r = await repondre(demande);
    if (typeof r !== 'string') return res.writeHead(r.statut).end(JSON.stringify({ error: r.error }));
    // réponse découpée n'importe où, comme sur le réseau
    const flux = Buffer.from(`${[...r].map((c) => JSON.stringify({ response: c })).join('\n')}\n${JSON.stringify({ done: true })}\n`);
    for (let i = 0; i < flux.length; i += 37) res.write(flux.subarray(i, i + 37));
    return res.end();
  });
  await new Promise((ok) => { ollama.listen(0, ok); });
  const qwen = creerRedacteur({ url: `http://localhost:${ollama.address().port}/`, modele: 'qwen-test' });
  const app = creerApp(ouvrirBase(':memory:'), { qwen, claude: { demander: (d) => claude(d) } });
  await new Promise((ok) => { serveur = app.listen(0, ok); });
  url = `http://localhost:${serveur.address().port}`;
});

after(() => { serveur.close(); ollama.close(); });

async function api(method, chemin, body) {
  const r = await fetch(url + chemin, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  return { status: r.status, corps: r.status === 204 ? null : await r.json() };
}

let decalage = 0;
async function match(bilan = 'le 4 a contesté, jlui ai rien dit') {
  decalage += 1;
  recues = [];
  const { corps } = await api('POST', '/api/montre/comptes-rendus', {
    v: 1, debut: DEBUT + decalage, equipes: ['LYS', 'ROC'], sprints: [], tab: null,
    periodes: [{ type: 0, depart: 0, duree: 45, debut: DEBUT, fin: DEBUT + 46 * 60, arrets: 0, ta: 1 }],
    journal: [{ type: 'carton', eq: 1, num: 7, c: 'R', motif: 'E4', min: '30', ts: DEBUT + 1770 }],
  });
  if (bilan) await api('PUT', `/api/matchs/${corps.id}/bilan`, { bilan, ressenti: null });
  return corps.id;
}

async function finis(id, combien = 1) {
  for (let i = 0; i < 200; i += 1) {
    const { corps } = await api('GET', `/api/matchs/${id}/rapports`);
    if (corps.filter((r) => ['pret', 'echec'].includes(r.etat)).length >= combien) return corps;
    await new Promise((ok) => { setTimeout(ok, 10); });
  }
  throw new Error('rapport jamais fini');
}

const rapport = (texte) => JSON.stringify({ texte });

test('rapport sur un carton rouge : écrit par Claude, texte retouché', async () => {
  claude = async (d) => { recues.push(d); return { texte: 'À la 30e minute, le n° 7 de ROC a taclé. [à préciser : la reprise du jeu]' }; };
  const id = await match('');
  const { corps } = await api('POST', `/api/matchs/${id}/rapports`, { evenement: 1, faits: 'tacle par derriere' });
  assert.match(corps.titre, /carton rouge, n° 7/);
  const [r] = await finis(id);
  claude = enPanne;
  assert.equal(r.par, 'claude');
  assert.equal(r.resultat.texte, 'À la 30e minute, le n° 7 de ROC a taclé. [à préciser : la reprise du jeu]');
  assert.deepEqual(r.resultat.aVerifier, []);
  assert.match(recues[0].texte, /tacle par derriere/);
  assert.equal((await api('PUT', `/api/rapports/${r.id}`, { texte: 'Corrigé' })).corps.resultat.texte, 'Corrigé');
});

test('une demande à la fois', async () => {
  let ensemble = 0;
  let maximum = 0;
  repondre = async () => {
    ensemble += 1;
    maximum = Math.max(maximum, ensemble);
    await new Promise((ok) => { setTimeout(ok, 20); });
    ensemble -= 1;
    return rapport('Texte');
  };
  const id = await match('');
  for (const faits of ['un', 'deux', 'trois']) await api('POST', `/api/matchs/${id}/rapports`, { faits });
  const tous = await finis(id, 3);
  assert.deepEqual(tous.map((r) => r.par), ['qwen', 'qwen', 'qwen']);
  assert.equal(maximum, 1);
});

test('échecs expliqués : modèle absent, réponse illisible, puis nouvel essai', async () => {
  repondre = () => ({ statut: 404, error: 'model not found' });
  const id = await match('');
  const { corps: { id: n } } = await api('POST', `/api/matchs/${id}/rapports`, { faits: 'x' });
  assert.match((await finis(id))[0].erreur, /qwen-test introuvable/);
  repondre = () => 'Voici le rapport demandé.';
  await api('POST', `/api/rapports/${n}/relancer`);
  assert.match((await finis(id))[0].erreur, /illisible/);
  repondre = () => rapport('Bien.');
  assert.equal((await api('POST', `/api/rapports/${n}/relancer`)).status, 202);
  assert.equal((await finis(id))[0].etat, 'pret');
  assert.equal((await api('DELETE', `/api/rapports/${n}`)).status, 204);
  assert.deepEqual((await api('GET', `/api/matchs/${id}/rapports`)).corps, []);
});

test('demandes refusées : rien d\'écrit, événement inconnu, personne pour rédiger', async () => {
  const id = await match('');
  assert.equal((await api('POST', `/api/matchs/${id}/rapports`, { faits: ' ' })).status, 400);
  assert.equal((await api('POST', `/api/matchs/${id}/rapports`, { evenement: 99, faits: 'x' })).status, 400);
  const sans = creerApp(ouvrirBase(':memory:')).listen(0);
  assert.equal((await fetch(`http://localhost:${sans.address().port}/api/matchs/1/rapports`, { method: 'POST' })).status, 503);
  sans.close();
});

test('rapport : le dernier corrigé donne le ton', async () => {
  repondre = () => rapport('Brouillon.');
  const id = await match('');
  const { corps } = await api('POST', `/api/matchs/${id}/rapports`, { faits: 'un' });
  await finis(id);
  await api('PUT', `/api/rapports/${corps.id}`, { texte: 'Mon rapport relu.' });
  await api('POST', `/api/matchs/${id}/rapports`, { faits: 'deux' });
  await finis(id, 2);
  assert.match(recues.at(-1).system, /ne reprends aucun fait :\nMon rapport relu\./);
});

test('Claude indisponible : Qwen fait le débrief, avec ceux déjà validés sous les yeux', async () => {
  const debriefer = async (id) => {
    await api('POST', `/api/claude/match-${id}`, { question: 'Débriefe ce match.' });
    for (let i = 0; i < 200; i += 1) {
      const e = (await api('GET', `/api/claude/match-${id}`)).corps[0];
      if (e.etat === 'pret' || e.etat === 'echec') return e;
      await new Promise((ok) => { setTimeout(ok, 10); });
    }
    throw new Error('débrief jamais fini');
  };
  repondre = () => JSON.stringify({ criteres: [{ critere: 'diagonale', niveau: 'MS', raison: 'Trop dans l\'axe.' }], debrief: 'Trop axial.', reponse: '', exercice: { theme: 'placement', texte: '' }, retenir: '' });
  const premier = await match('tjrs ds l\'axe');
  assert.equal((await debriefer(premier)).par, 'qwen');
  assert.doesNotMatch(recues.at(-1).system, /déjà validés/); // rien n'est encore validé
  await api('POST', `/api/matchs/${premier}/valider`);

  await debriefer(await match('encore ds l\'axe'));
  assert.match(recues.at(-1).system, /déjà validés[\s\S]*Notes : tjrs ds l'axe\nDébrief validé : \{"criteres":\[\{"critere":"diagonale","niveau":"MS".*"debrief":"Trop axial\."/);
  assert.match(recues.at(-1).prompt, /encore ds l'axe/);
  // le point sur la saison : tout le carnet est dans le message
  repondre = () => JSON.stringify({ reponse: 'Placement à revoir.', retenir: '' });
  await api('POST', '/api/claude/saison', { question: 'Fais le point.', choix: 'qwen' });
  await new Promise((ok) => { setTimeout(ok, 50); });
  const [point] = (await api('GET', '/api/claude/saison')).corps;
  assert.deepEqual([point.par, point.reponse], ['qwen', 'Placement à revoir.']);
  assert.match(recues.at(-1).prompt, /Matchs :\n- 2026-[\s\S]*Manquement significatif : diagonale[\s\S]*Derniers débriefs :\n2026-.* : Trop axial\./i);
});

test('confié à Qwen : Claude n\'est pas appelé ; choix impossible refusé', async () => {
  let appels = 0;
  claude = async () => { appels += 1; return { texte: 'Claude.' }; };
  repondre = (d) => (d.prompt.includes('Arbitre :') ? JSON.stringify({ debrief: 'Vu.' }) : rapport('Qwen.'));
  const id = await match('');
  const { corps } = await api('POST', `/api/matchs/${id}/rapports`, { faits: 'x', choix: 'qwen' });
  const [r] = await finis(id);
  assert.deepEqual([r.choix, r.par, r.resultat.texte, appels], ['qwen', 'qwen', 'Qwen.', 0]);
  await api('POST', `/api/rapports/${corps.id}/relancer`, { choix: 'claude' });
  assert.equal((await finis(id))[0].par, 'claude');
  await api('POST', `/api/claude/match-${id}`, { question: 'Débriefe.', choix: 'qwen' });
  await new Promise((ok) => { setTimeout(ok, 50); });
  const [e] = (await api('GET', `/api/claude/match-${id}`)).corps;
  assert.deepEqual([e.choix, e.par, e.debrief, appels], ['qwen', 'qwen', 'Vu.', 1]);
  assert.equal((await api('POST', `/api/matchs/${id}/rapports`, { faits: 'x', choix: 'voisin' })).status, 503);
  claude = enPanne;
});

test('Qwen apprend du dernier texte validé et des corrections, pas de ce qui attend', async () => {
  const claudeEcrit = (debrief) => async () => ({ debrief, reponse: '', criteres: [{ critere: 'fautes', niveau: 'PF', raison: 'Tacle vu.' }], exercice: { theme: 'lecture', texte: `Exercice ${debrief}` }, retenir: '' });
  const demander = async (id, question, choix) => {
    await api('POST', `/api/claude/match-${id}`, { question, choix });
    await new Promise((ok) => { setTimeout(ok, 50); });
  };
  const [repris, attente] = [await match('tacle un'), await match('tacle deux')];
  claude = claudeEcrit('Premier.');
  await demander(repris, 'Débriefe ce match.');
  claude = claudeEcrit('Corrigé.');
  await demander(repris, 'le tacle etait a la 30e');
  await api('POST', `/api/matchs/${repris}/valider`);
  claude = claudeEcrit('Attente.');
  await demander(attente, 'Débriefe ce match.');
  claude = enPanne;

  repondre = () => JSON.stringify({ debrief: 'Vu.' });
  await demander(await match('tacle trois'), 'Débriefe ce match.', 'qwen');
  const { system } = recues.at(-1);
  assert.match(system, /Notes : tacle un\nIl a fait corriger : le tacle etait a la 30e\nDébrief validé : .*"debrief":"Corrigé\.","exercice":\{"theme":"lecture","texte":"Exercice Corrigé\."\}/);
  assert.doesNotMatch(system, /tacle deux|Premier\.|Attente\./);
});

test('souvenirs : les plus proches d\'abord, sans dépasser la place', () => {
  const souvenir = (mots, texte = mots) => ({ mots, texte });
  assert.deepEqual(choisir('trop dans l\'axe, contestations', [
    souvenir('filets pas vérifiés'), souvenir('le 8 contestait'), souvenir('dans l\'axe', 'x'.repeat(200)), souvenir('retard'),
  ], { nombre: 2, place: 100 }), ['le 8 contestait', 'retard']);
});

test('lecture tolérante : texte autour du JSON, nombres inconnus signalés', () => {
  assert.deepEqual(lireJson('```json\n{"texte":"Un."}\n```'), { texte: 'Un.' });
  assert.deepEqual(nombresInconnus('45+2, n° 9', "45' et n° 9"), ['2']);
});
