// Discussions avec Claude : le processus est remplacé par un faux, l'API est réelle.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { creerClaude } from '../src/agent.js';

let serveur;
let url;
let base;
const demandes = [];
let repondre = async () => ({ reponse: 'Bien.', propositions: [] });
const claude = { modele: 'sonnet', demander: (d) => { demandes.push(d); return repondre(d); } };

async function api(method, chemin, corps) {
  const r = await fetch(`${url}/api${chemin}`, { method, headers: { 'Content-Type': 'application/json' }, body: corps && JSON.stringify(corps) });
  const texte = await r.text();
  return { status: r.status, corps: texte ? JSON.parse(texte) : null };
}
const attendre = async (sujet) => {
  for (let i = 0; i < 100; i += 1) {
    const { corps } = await api('GET', `/claude/${sujet}`);
    if (corps.length > 0 && corps.every((e) => e.etat === 'pret' || e.etat === 'echec')) return corps;
    await new Promise((ok) => { setTimeout(ok, 10); });
  }
  throw new Error('pas de réponse');
};
const nouveauMatch = async () => (await api('POST', '/matchs', { date: '2026-01-10T15:00', equipe_dom: 'CUB', equipe_ext: 'MED' })).corps.id;

before(async () => {
  base = ouvrirBase(':memory:');
  serveur = creerApp(base, { claude }).listen(0);
  await new Promise((ok) => { serveur.once('listening', ok); });
  url = `http://localhost:${serveur.address().port}`;
});
after(() => serveur.close());

test('question posée, réponse gardée, suite de la discussion', async () => {
  const id = await nouveauMatch();
  assert.equal((await api('POST', `/claude/match-${id}`, { question: ' Analyse. ' })).status, 202);
  const [e] = await attendre(`match-${id}`);
  assert.deepEqual([e.question, e.reponse, e.etat, e.demande], ['Analyse.', 'Bien.', 'pret', undefined]);
  await api('POST', `/claude/match-${id}`, { question: 'Et le placement ?' });
  await attendre(`match-${id}`);
  assert.match(demandes.at(-1).texte, new RegExp(`identifiant ${id}\\.[\\s\\S]*Arbitre : Analyse\\.\\nToi : Bien\\.\\n\\nArbitre : Et le placement \\?$`));
});

test('refus : sujet inconnu, question vide, réponse déjà en cours', async () => {
  assert.equal((await api('POST', '/claude/match-9999', { question: 'x' })).status, 404);
  assert.equal((await api('POST', '/claude/theme-meteo', { question: 'x' })).status, 404);
  assert.equal((await api('POST', '/claude/saison', { question: ' ' })).status, 400);
  let finir;
  repondre = () => new Promise((ok) => { finir = ok; });
  await api('POST', '/claude/saison', { question: 'Un' });
  assert.equal((await api('POST', '/claude/saison', { question: 'Deux' })).status, 409);
  finir({ reponse: 'Fini.', propositions: [] });
  assert.equal((await attendre('saison')).length, 1);
});

test('propositions : les inutilisables écartées, les autres ajoutées une seule fois', async () => {
  const id = await nouveauMatch();
  await api('PUT', `/matchs/${id}/notes/courage`, { niveau: 1, auteur: 'observateur' });
  repondre = async () => ({ reponse: 'Voici.', propositions: [
    { type: 'debrief', theme: 'placement', constat: 'J\'étais trop dans l\'axe.', mots: 'tjrs ds l\'axe' },
    { type: 'critere', critere: 'diagonale', niveau: 'PA', raison: 'Trop axial.' },
    { type: 'critere', critere: 'courage', niveau: 'PF', raison: 'x' },
    { type: 'retenir', texte: 'Trop axial dans les matchs calmes.' },
    { type: 'debrief', theme: 'meteo', constat: 'x' }, { type: 'exercice', theme: 'placement' }, null,
  ] });
  await api('POST', `/claude/match-${id}`, { question: 'jsuis tjrs ds l\'axe' });
  const [e] = await attendre(`match-${id}`);
  assert.deepEqual(e.propositions.map((p) => p.type), ['debrief', 'critere', 'critere', 'retenir']);
  const garder = (n) => api('POST', `/claude/echanges/${e.id}/garder`, { n });
  assert.equal((await garder(0)).corps.debrief.constat, 'J\'étais trop dans l\'axe.');
  assert.equal((await garder(0)).status, 409);
  assert.equal((await garder(1)).corps.note.niveau, 2);
  assert.match((await garder(2)).corps.erreur, /observateur/);
  await garder(3);
  assert.equal((await garder(9)).status, 404);
  assert.equal((await api('GET', '/enseignements')).corps.at(-1).texte, 'Trop axial dans les matchs calmes.');
  assert.equal(base.prepare('SELECT note FROM exemples').get().note, 'tjrs ds l\'axe');
});

test('un débrief n\'est proposé que sur un match, avec les seuls mots de l\'arbitre', async () => {
  const debrief = { type: 'debrief', theme: 'parole', constat: 'Voix posée.', mots: 'inventé' };
  repondre = async () => ({ reponse: 'Ok.', propositions: [debrief, { type: 'exercice', theme: 'parole', texte: 'Phrases prêtes' }] });
  await api('POST', '/claude/theme-parole', { question: 'Alors ?' });
  assert.deepEqual((await attendre('theme-parole'))[0].propositions, [{ type: 'exercice', theme: 'parole', texte: 'Phrases prêtes' }]);
  const id = await nouveauMatch();
  await api('POST', `/claude/match-${id}`, { question: 'Alors ?' });
  assert.equal((await attendre(`match-${id}`))[0].propositions[0].mots, '');
});

test('échec affiché puis remplacé par l\'essai suivant, réponse arrêtée', async () => {
  repondre = async () => { throw new Error('limite atteinte'); };
  await api('POST', '/claude/theme-sifflet', { question: 'Un' });
  assert.equal((await attendre('theme-sifflet'))[0].erreur, 'limite atteinte');
  repondre = ({ signal }) => new Promise((_, non) => { signal.addEventListener('abort', () => non(new Error('arrêté'))); });
  const { corps } = await api('POST', '/claude/theme-sifflet', { question: 'Deux' });
  assert.equal((await api('GET', '/claude/theme-sifflet')).corps.length, 1);
  assert.equal((await api('DELETE', `/claude/echanges/${corps.id}`)).status, 204);
  assert.deepEqual((await api('GET', '/claude/theme-sifflet')).corps, []);
});

test('sans jeton, Claude n\'est pas proposé', async () => {
  const sans = creerApp(ouvrirBase(':memory:')).listen(0);
  await new Promise((ok) => { sans.once('listening', ok); });
  const adresse = `http://localhost:${sans.address().port}/api/claude`;
  assert.equal(await (await fetch(adresse)).json(), null);
  assert.equal((await fetch(`${adresse}/saison`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"question":"x"}' })).status, 503);
  sans.close();
});

// ---- Appel de Claude Code ----

const faux = (script) => {
  const fichier = join(mkdtempSync(join(tmpdir(), 'claude-')), 'claude');
  writeFileSync(fichier, `#!${process.execPath}\n${script}`);
  chmodSync(fichier, 0o755);
  return creerClaude({ jeton: 'jeton-abonnement', adresse: 'http://127.0.0.1:1', commande: fichier });
};
const demande = { consignes: 'c', texte: 'question', format: { type: 'object' } };

test('Claude Code : l\'abonnement seul, jamais une clé API, et la lecture seule', async () => {
  process.env.ANTHROPIC_API_KEY = 'cle-payante';
  const recu = await faux(`
    const options = process.argv.slice(2);
    process.stdin.on('data', (texte) => console.log(JSON.stringify({ is_error: false, structured_output: {
      texte: String(texte), cle: process.env.ANTHROPIC_API_KEY ?? null, jeton: process.env.CLAUDE_CODE_OAUTH_TOKEN, options } })));`).demander(demande);
  delete process.env.ANTHROPIC_API_KEY;
  assert.deepEqual([recu.texte, recu.cle, recu.jeton], ['question', null, 'jeton-abonnement']);
  const option = (nom) => recu.options[recu.options.indexOf(nom) + 1];
  assert.equal(option('--tools'), '');
  assert.equal(option('--allowedTools'), 'mcp__tempo__saison,mcp__tempo__match,mcp__tempo__theme');
  assert.equal(JSON.parse(option('--mcp-config')).mcpServers.tempo.env.TEMPO_LECTURE_SEULE, '1');
});

test('Claude Code : pannes expliquées', async () => {
  const panne = (texte) => faux(`console.log(JSON.stringify({ is_error: true, result: ${JSON.stringify(texte)} }));`).demander(demande);
  await assert.rejects(panne('You\'ve hit your session limit'), /limite de votre abonnement/);
  await assert.rejects(panne('Invalid bearer token'), /setup-token/);
  await assert.rejects(creerClaude({ jeton: 'x', adresse: '', commande: '/absent' }).demander(demande), /pas installé/);
});
