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
let repondre = async () => ({ reponse: 'Bien.' });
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

test('débrief : tout le match envoyé, grille remplie, puis validée d\'un coup', async () => {
  const id = await nouveauMatch();
  await api('PUT', `/matchs/${id}/bilan`, { bilan: 'tjrs ds l\'axe', ressenti: 3 });
  await api('PUT', `/matchs/${id}/notes/courage`, { niveau: 1, auteur: 'observateur' });
  repondre = async () => ({
    reponse: 'Bon match.',
    criteres: [
      { critere: 'diagonale', niveau: 'PA', raison: 'Trop axial.' }, { critere: 'courage', niveau: 'PF', raison: 'x' },
      { critere: 'meteo', niveau: 'PA', raison: 'x' }, { critere: 'fautes', niveau: 'ZZ', raison: 'x' }, null,
    ],
    exercice: { theme: 'placement', texte: 'Angle opposé à l\'assistant.' },
    retenir: 'Trop axial dans les matchs calmes.',
  });
  assert.equal((await api('POST', `/claude/match-${id}`, { question: ' Débriefe. ' })).status, 202);
  const [e] = await attendre(`match-${id}`);
  assert.deepEqual([e.question, e.reponse, e.par, e.demande], ['Débriefe.', 'Bon match.', 'claude', undefined]);
  assert.deepEqual(e.aGarder.map((p) => [p.type, p.etat]), [['exercice', 'propose'], ['retenir', 'propose']]);
  assert.match(demandes.at(-1).texte, /CUB - MED[\s\S]*Ses notes à chaud :\ntjrs ds l'axe[\s\S]*courage \(.*\) : MS[\s\S]*Arbitre : Débriefe\.$/);

  const notes = async () => Object.fromEntries((await api('GET', `/matchs/${id}`)).corps.notes.map((n) => [n.critere, [n.niveau, n.auteur]]));
  assert.deepEqual(await notes(), { courage: [1, 'observateur'], diagonale: [2, 'propose'] });

  // la conclusion est retirée, le reste validé
  assert.equal((await api('PUT', `/claude/echanges/${e.id}/a-garder/1`, { garder: false })).corps.aGarder[1].etat, 'ecarte');
  await api('POST', `/matchs/${id}/valider`);
  await api('POST', `/matchs/${id}/valider`); // un deuxième appui n'ajoute rien
  assert.deepEqual(await notes(), { courage: [1, 'observateur'], diagonale: [2, 'arbitre'] });
  assert.deepEqual((await api('GET', '/debriefs')).corps.conseils.map((c) => c.texte), ['Angle opposé à l\'assistant.']);
  assert.deepEqual((await api('GET', '/enseignements')).corps, []);
});

test('réponse à Claude : la suite est envoyée, l\'exercice corrigé remplace le premier', async () => {
  const id = await nouveauMatch();
  const avant = (await api('GET', '/debriefs')).corps.conseils.length;
  const exercice = (texte) => async () => ({ reponse: 'Noté.', criteres: [], exercice: { theme: 'parole', texte }, retenir: '' });
  repondre = exercice('Un');
  await api('POST', `/claude/match-${id}`, { question: 'Débriefe.' });
  await attendre(`match-${id}`);
  repondre = exercice('Deux');
  await api('POST', `/claude/match-${id}`, { question: 'Non, autre chose.' });
  await attendre(`match-${id}`);
  assert.match(demandes.at(-1).texte, /Arbitre : Débriefe\.\nToi : Noté\.\n\nArbitre : Non, autre chose\.$/);
  await api('POST', `/matchs/${id}/valider`);
  assert.deepEqual((await api('GET', '/debriefs')).corps.conseils.slice(avant).map((c) => c.texte), ['Deux']);
});

test('retour sur un débrief validé : la note en place attend l\'accord, celle de l\'observateur ne bouge pas', async () => {
  const id = await nouveauMatch();
  const ecrire = (corps) => api('POST', `/matchs/${id}/debrief`, corps);
  const etat = async () => (await api('GET', '/matchs')).corps.find((m) => m.id === id).debrief;
  const notes = async () => Object.fromEntries((await api('GET', `/matchs/${id}`)).corps.notes.map((n) => [n.critere, [n.niveau, n.auteur]]));
  await api('PUT', `/matchs/${id}/notes/courage`, { niveau: 1, auteur: 'observateur' });
  const { corps } = await ecrire({ debrief: 'Bien.', criteres: [{ critere: 'fautes', niveau: 'PA', raison: 'a' }, { critere: 'sifflet', niveau: 'PF', raison: 'b' }] });
  assert.deepEqual([corps.debrief, corps.etat, corps.valide, await etat()], ['Bien.', 'pret', 0, 'a_valider']);
  await api('POST', `/matchs/${id}/valider`);
  assert.equal(await etat(), 'fait');

  repondre = async () => ({
    debrief: 'Bien, tacle vu.', reponse: 'C\'est corrigé.', exercice: { theme: 'lecture', texte: '' }, retenir: '',
    criteres: [{ critere: 'fautes', niveau: 'QA', raison: 'Tacle vu.' }, { critere: 'sifflet', niveau: 'PF', raison: 'autre' }, { critere: 'courage', niveau: 'PF', raison: 'x' }],
  });
  await api('POST', `/claude/match-${id}`, { question: 'le tacle, je l\'ai vu', choix: 'claude' });
  const e = (await attendre(`match-${id}`)).at(-1);
  assert.match(demandes.at(-1).texte, /Débrief actuel :\nBien\./);
  assert.deepEqual(e.aGarder, [{ type: 'critere', critere: 'fautes', niveau: 3, texte: 'Tacle vu.', etat: 'propose' }]);
  assert.deepEqual([await notes(), await etat()], [{ courage: [1, 'observateur'], fautes: [2, 'arbitre'], sifflet: [4, 'arbitre'] }, 'a_valider']);
  await api('POST', `/matchs/${id}/valider`);
  assert.deepEqual([(await notes()).fautes, await etat()], [[3, 'arbitre'], 'fait']);
  assert.equal((await ecrire({ debrief: ' ' })).status, 400);
});

test('saison : la conclusion se garde une seule fois', async () => {
  repondre = async () => ({ reponse: 'Vu.', retenir: 'Décroche quand le match est calme.' });
  await api('POST', '/claude/saison', { question: 'Fais le point.' });
  const [e] = await attendre('saison');
  const garder = () => api('PUT', `/claude/echanges/${e.id}/a-garder/0`, { garder: true });
  assert.equal((await garder()).corps.aGarder[0].etat, 'garde');
  assert.equal((await garder()).status, 404);
  assert.equal((await api('GET', '/enseignements')).corps.at(-1).texte, 'Décroche quand le match est calme.');
});

test('refus : sujet inconnu, question vide, réponse déjà en cours', async () => {
  assert.equal((await api('POST', '/claude/match-9999', { question: 'x' })).status, 404);
  assert.equal((await api('POST', '/claude/meteo', { question: 'x' })).status, 404);
  assert.equal((await api('POST', '/claude/saison', { question: ' ' })).status, 400);
  let finir;
  repondre = () => new Promise((ok) => { finir = ok; });
  await api('POST', '/claude/saison', { question: 'Un' });
  assert.equal((await api('POST', '/claude/saison', { question: 'Deux' })).status, 409);
  await new Promise((ok) => { setTimeout(ok, 10); });
  finir({ reponse: 'Fini.' });
  assert.equal((await attendre('saison')).at(-1).reponse, 'Fini.');
});

test('échec affiché puis remplacé par l\'essai suivant, réponse arrêtée', async () => {
  const id = await nouveauMatch();
  repondre = async () => { throw new Error('limite atteinte'); };
  await api('POST', `/claude/match-${id}`, { question: 'Un' });
  assert.equal((await attendre(`match-${id}`))[0].erreur, 'limite atteinte');
  repondre = ({ signal }) => new Promise((_, non) => { signal.addEventListener('abort', () => non(new Error('arrêté'))); });
  const { corps } = await api('POST', `/claude/match-${id}`, { question: 'Deux' });
  assert.equal((await api('GET', `/claude/match-${id}`)).corps.length, 1);
  assert.equal((await api('DELETE', `/claude/echanges/${corps.id}`)).status, 204);
  assert.deepEqual((await api('GET', `/claude/match-${id}`)).corps, []);
  repondre = async () => ({ reponse: 'Libre.' }); // la file n'est pas bloquée
  await api('POST', `/claude/match-${id}`, { question: 'Trois' });
  assert.equal((await attendre(`match-${id}`))[0].reponse, 'Libre.');
});

test('ni Claude ni Qwen : rien n\'est proposé', async () => {
  const sans = creerApp(ouvrirBase(':memory:')).listen(0);
  await new Promise((ok) => { sans.once('listening', ok); });
  const adresse = `http://localhost:${sans.address().port}/api/claude`;
  assert.deepEqual(await (await fetch(adresse)).json(), { claude: false, qwen: false });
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
