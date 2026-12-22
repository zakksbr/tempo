// Brouillons de Qwen, avec un faux Ollama : ce qui est envoyé, ce qui est accepté, la file d'attente.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { ouvrirBase } from '../src/base.js';
import { creerApp } from '../src/app.js';
import { creerRedacteur } from '../src/redacteur.js';
import { lireDebrief, nombresInconnus } from '../src/consignes.js';
import { choisirExemples } from '../src/exemples.js';
import { couperEnDeux, decouperEnIdees } from '../src/notes.js';

const DEBUT = 1_790_000_000;
let ollama;
let serveur;
let url;
let recues = [];
let repondre; // (demande) -> texte, ou { statut, error }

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
  const redacteur = creerRedacteur({ url: `http://localhost:${ollama.address().port}/`, modele: 'qwen-test' });
  const app = creerApp(ouvrirBase(':memory:'), { redacteur });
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
    v: 1, debut: DEBUT + decalage, equipes: ['CUB', 'MOR'], sprints: [], tab: null,
    periodes: [{ type: 0, depart: 0, duree: 45, debut: DEBUT, fin: DEBUT + 46 * 60, arrets: 0, ta: 1 }],
    journal: [{ type: 'carton', eq: 1, num: 7, c: 'R', motif: 'E4', min: '30', ts: DEBUT + 1770 }],
  });
  if (bilan) await api('PUT', `/api/matchs/${corps.id}/bilan`, { bilan, ressenti: null });
  return corps.id;
}

async function finie(id, combien = 1) {
  for (let i = 0; i < 200; i += 1) {
    const { corps } = await api('GET', `/api/matchs/${id}/redactions`);
    if (corps.filter((r) => ['pret', 'echec'].includes(r.etat)).length >= combien) return corps;
    await new Promise((ok) => { setTimeout(ok, 10); });
  }
  throw new Error('rédaction jamais finie');
}

const debrief = (...themes) => JSON.stringify({ themes });

test('débrief : notes et faits envoyés, brouillon par thème, rien d\'enregistré', async () => {
  repondre = () => debrief(
    { theme: 'physique', notes: [2], constat: 'Fatigué dès la 78e.', a_travailler: '' },
    { theme: 'discipline', notes: [1], constat: 'Le n° 4 a contesté.', a_travailler: '' },
  );
  const id = await match('- le 4 a contesté, jlui ai rien dit\n- cuit a la fin\n- filets pas verifies');
  assert.equal((await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' })).status, 202);
  const [r] = await finie(id);
  assert.equal(r.etat, 'pret');
  assert.deepEqual(r.resultat, [
    { n: 0, theme: 'discipline', notes: ['le 4 a contesté, jlui ai rien dit'], constat: 'Le n° 4 a contesté.', a_travailler: '', aVerifier: [] },
    { n: 1, theme: 'physique', notes: ['cuit a la fin'], constat: 'Fatigué dès la 78e.', a_travailler: '', aVerifier: ['78'] }, // 78 : inventé
    { n: 2, theme: null, notes: ['filets pas verifies'], constat: 'filets pas verifies', a_travailler: '', aVerifier: [] }, // oublié par Qwen
  ]);
  const [demande] = recues;
  assert.equal(demande.model, 'qwen-test');
  assert.equal(demande.think, false);
  assert.equal(demande.format.type, 'object');
  assert.match(demande.prompt, /30', carton rouge, n° 7, équipe MOR, Faute grossière/);
  assert.match(demande.prompt, /1\. le 4 a contesté, jlui ai rien dit\n2\. cuit a la fin/);
  assert.deepEqual((await api('GET', `/api/matchs/${id}`)).corps.debriefs, []);
});

test('relecture : une proposition ignorée, puis la dernière efface le brouillon', async () => {
  repondre = () => debrief({ theme: 'parole', notes: [1], constat: 'A', a_travailler: '' }, { theme: 'sifflet', notes: [1], constat: 'B', a_travailler: '' });
  const id = await match();
  const { corps } = await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' });
  await finie(id);
  const reste = await api('PUT', `/api/redactions/${corps.id}`, { retirer: 0 });
  assert.deepEqual(reste.corps.resultat.map((t) => t.theme), ['sifflet']);
  assert.equal((await api('PUT', `/api/redactions/${corps.id}`, { retirer: 1 })).corps, null);
  assert.deepEqual((await api('GET', `/api/matchs/${id}/redactions`)).corps, []);
});

test('nouveau débrief demandé : l\'ancien brouillon est remplacé', async () => {
  repondre = () => debrief({ theme: 'parole', constat: 'A', a_travailler: '' });
  const id = await match();
  await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' });
  await finie(id);
  await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' });
  assert.equal((await finie(id)).length, 1);
});

test('rapport sur un carton rouge : faits envoyés, texte retouché', async () => {
  repondre = () => 'Rapport : À la 30e minute, le n° 7 de MOR a taclé. [à préciser : la reprise du jeu]';
  const id = await match('');
  const { corps } = await api('POST', `/api/matchs/${id}/redactions`, { type: 'rapport', evenement: 1, faits: 'tacle par derriere' });
  assert.match(corps.titre, /carton rouge, n° 7/);
  const [r] = await finie(id);
  assert.equal(r.resultat.texte, 'À la 30e minute, le n° 7 de MOR a taclé. [à préciser : la reprise du jeu]');
  assert.deepEqual(r.resultat.aVerifier, []);
  assert.match(recues[0].prompt, /tacle par derriere/);
  assert.equal(recues[0].format, undefined);
  assert.equal((await api('PUT', `/api/redactions/${r.id}`, { texte: 'Corrigé' })).corps.resultat.texte, 'Corrigé');
});

test('une rédaction à la fois', async () => {
  let ensemble = 0;
  let maximum = 0;
  repondre = async () => {
    ensemble += 1;
    maximum = Math.max(maximum, ensemble);
    await new Promise((ok) => { setTimeout(ok, 20); });
    ensemble -= 1;
    return 'Texte';
  };
  const id = await match('');
  for (const faits of ['un', 'deux', 'trois']) await api('POST', `/api/matchs/${id}/redactions`, { type: 'rapport', faits });
  assert.equal((await finie(id, 3)).length, 3);
  assert.equal(maximum, 1);
});

test('échecs expliqués : modèle absent, réponse illisible', async () => {
  repondre = () => ({ statut: 404, error: 'model not found' });
  const id = await match();
  await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' });
  assert.match((await finie(id))[0].erreur, /qwen-test introuvable/);
  repondre = () => 'Voici le débrief demandé.';
  await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' });
  const [r] = await finie(id);
  assert.equal(r.etat, 'echec');
  assert.match(r.erreur, /illisible/);
  repondre = () => debrief({ theme: 'parole', constat: 'A', a_travailler: '' });
  assert.equal((await api('POST', `/api/redactions/${r.id}/relancer`)).status, 202);
  assert.equal((await finie(id))[0].etat, 'pret');
});

test('demandes refusées : pas de notes, pas de Qwen', async () => {
  const id = await match('');
  assert.equal((await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' })).status, 400);
  assert.equal((await api('POST', `/api/matchs/${id}/redactions`, { type: 'rapport', faits: ' ' })).status, 400);
  assert.equal((await api('POST', `/api/matchs/${id}/redactions`, { type: 'rapport', evenement: 99, faits: 'x' })).status, 400);
  const sans = creerApp(ouvrirBase(':memory:')).listen(0);
  const adresse = `http://localhost:${sans.address().port}`;
  assert.equal(await (await fetch(`${adresse}/api/redacteur`)).json(), null);
  assert.equal((await fetch(`${adresse}/api/matchs/1/redactions`, { method: 'POST' })).status, 503);
  sans.close();
});

test('proposition gardée : ajoutée au débrief, puis montrée en exemple', async () => {
  repondre = () => debrief({ theme: 'parole', notes: [1], constat: 'Beaucoup de contestations.', a_travailler: '' });
  const id = await match('bcp de contestations du banc');
  await api('PUT', `/api/matchs/${id}/debrief/discipline`, { evaluation: 2, constat: 'Déjà écrit.', a_travailler: '' });
  const { corps } = await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' });
  await finie(id);
  const garder = (reste) => api('POST', `/api/redactions/${corps.id}/garder`, { n: 0, constat: 'Le banc a beaucoup contesté.', a_travailler: 'Rappeler à l\'ordre plus tôt.', ...reste });
  assert.equal((await garder({ theme: null })).status, 400);
  assert.equal((await garder({ n: 7, theme: 'discipline' })).status, 404);
  const r = await garder({ theme: 'discipline' }); // Qwen avait dit « parole »
  assert.deepEqual(r.corps, {
    debrief: { theme: 'discipline', evaluation: 2, constat: 'Déjà écrit.\nLe banc a beaucoup contesté.', a_travailler: 'Rappeler à l\'ordre plus tôt.' },
    redaction: null,
  });
  assert.equal((await api('GET', '/api/redacteur')).corps.exemples, 1);

  const suivant = await match('encore des contestations du banc');
  await api('POST', `/api/matchs/${suivant}/redactions`, { type: 'debrief' });
  await finie(suivant);
  assert.match(recues[0].system, /Note : bcp de contestations du banc\nGardé : .*"theme":"discipline".*Le banc a beaucoup contesté/);
  assert.doesNotMatch(recues[0].prompt, /Le banc a beaucoup/);
});

test('saisie gardée, proposition coupée en deux thèmes, puis ajoutée avec son évaluation', async () => {
  repondre = () => debrief({ theme: 'assistants', notes: [1], constat: 'Mes assistants étaient bien et mes gestes parfaits.', a_travailler: '' });
  const id = await match('mes assistants étaient bien et mes gestes parfaits');
  const { corps: { id: n } } = await api('POST', `/api/matchs/${id}/redactions`, { type: 'debrief' });
  await finie(id);
  const saisie = { n: 0, theme: 'assistants', evaluation: 3, constat: 'Mes assistants étaient bien et mes gestes excellents.', a_travailler: '' };
  await api('PUT', `/api/redactions/${n}`, { modifier: saisie });
  const [relu] = (await api('GET', `/api/matchs/${id}/redactions`)).corps;
  assert.equal(relu.resultat[0].saisie.constat, saisie.constat); // toujours là en revenant
  assert.equal(relu.resultat[0].constat, 'Mes assistants étaient bien et mes gestes parfaits.');

  const coupe = (await api('PUT', `/api/redactions/${n}`, { couper: saisie })).corps.resultat;
  assert.deepEqual(coupe.map((p) => [p.n, p.saisie.theme, p.saisie.constat]), [
    [0, 'assistants', 'Mes assistants étaient bien.'], [1, null, 'Mes gestes excellents.'],
  ]);
  // une frappe envoyée en retard, d'avant la coupe, n'écrase rien
  assert.deepEqual((await api('PUT', `/api/redactions/${n}`, { modifier: saisie })).corps.resultat, coupe);

  const garder = (p) => api('POST', `/api/redactions/${n}/garder`, { a_travailler: '', ...p });
  assert.equal((await garder({ n: 1, theme: 'sifflet', evaluation: 9, constat: 'x' })).status, 400);
  assert.equal((await garder({ n: 1, theme: 'sifflet', evaluation: 3, constat: 'Mes gestes étaient excellents.' })).corps.debrief.evaluation, 3);
  await garder({ n: 0, theme: 'assistants', constat: 'Mes assistants étaient bien.' });
  const { debriefs } = (await api('GET', `/api/matchs/${id}`)).corps;
  assert.deepEqual(debriefs.map((d) => [d.theme, d.evaluation]).sort(), [['assistants', null], ['sifflet', 3]]);
});

test('texte coupé en deux idées', () => {
  assert.deepEqual(couperEnDeux('J\'ai crié. Le banc aussi.'), ['J\'ai crié.', 'Le banc aussi.']);
  assert.deepEqual(couperEnDeux('bien placé, mais trop lent'), ['Bien placé.', 'Trop lent.']);
  assert.deepEqual(couperEnDeux('Trop lent.'), ['Trop lent.', 'Trop lent.']);
});

test('exemples : les plus proches d\'abord, sans dépasser la place', () => {
  const exemple = (id, note, corrige = 0) => ({ id, note, constat: 'x', a_travailler: '', corrige });
  const choisis = choisirExemples('trop dans l\'axe, contestations', [
    exemple(1, 'filets pas vérifiés'), exemple(2, 'le 8 contestait'), exemple(3, 'dans l\'axe'.padEnd(1600, '.')), exemple(4, 'retard', 1),
  ]);
  assert.deepEqual(choisis.map((e) => e.id), [2, 4, 1]);
});

test('notes découpées en idées', () => {
  assert.deepEqual(decouperEnIdees('- cuit a la fin\n2) trop dans l\'axe. Le 8 a contesté !\n\n...'), ['cuit a la fin', 'trop dans l\'axe.', 'Le 8 a contesté !']);
  assert.deepEqual(decouperEnIdees('victoire 7 0'), ['victoire 7 0']);
});

test('rapport : le dernier corrigé donne le ton', async () => {
  repondre = () => 'Brouillon.';
  const id = await match('');
  const { corps } = await api('POST', `/api/matchs/${id}/redactions`, { type: 'rapport', faits: 'un' });
  await finie(id);
  await api('PUT', `/api/redactions/${corps.id}`, { texte: 'Mon rapport relu.' });
  await api('POST', `/api/matchs/${id}/redactions`, { type: 'rapport', faits: 'deux' });
  await finie(id, 2);
  assert.match(recues.at(-1).system, /ne reprends aucun fait :\nMon rapport relu\./);
});

test('lecture tolérante : texte autour du JSON, thème inconnu, thème en double', () => {
  const lu = lireDebrief(`\`\`\`json\n${debrief(
    { theme: 'parole', notes: [1, 9], constat: 'Un.', a_travailler: '' }, { theme: 'meteo', constat: 'Pluie' }, { theme: 'parole', constat: 'Deux.', a_travailler: 'Parler fort.' },
  )}\n\`\`\``, { source: '', idees: ['une idée'] });
  assert.deepEqual(lu, [{ n: 0, theme: 'parole', notes: ['une idée'], constat: 'Un.\nDeux.', a_travailler: 'Parler fort.', aVerifier: [] }]);
  assert.deepEqual(nombresInconnus('45+2, n° 9', "45' et n° 9"), ['2']);
});
