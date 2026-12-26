// Réponses de Claude et de Qwen : contenus inattendus, arrêts, relais.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { creerRedacteur } from '../src/redacteur.js';
import { creerRelais } from '../src/relais.js';
import { FICHE, attendreLaReponse, demarrer } from '../essai.js';

async function ouvrir(t, reponse) {
  const s = await demarrer({ claude: { demander: async (d) => (typeof reponse === 'function' ? reponse(d) : reponse) } });
  t.after(s.fermer);
  const { corps: { id } } = await s.api('POST', '/matchs', FICHE);
  return { ...s, id, demander: async () => { await s.api('POST', `/claude/match-${id}`, { question: 'Débriefe ce match.' }); return attendreLaReponse(s, `match-${id}`); } };
}

test('critères inventés, niveaux faux, thème inconnu : écartés, le reste est gardé', async (t) => {
  const s = await ouvrir(t, {
    criteres: [{ critere: 'lois', niveau: 'PA', raison: ' ok ' }, { critere: 'inventé', niveau: 'PF' }, { critere: 'sifflet', niveau: '5' }, null, 'x', { critere: 'fautes', niveau: 'QA' }],
    debrief: 'Bien.', reponse: 12, exercice: { theme: 'inconnu', texte: 'x' }, retenir: ['a'],
  });
  const [e] = await s.demander();
  assert.deepEqual([e.etat, e.debrief, e.reponse, e.aGarder], ['pret', 'Bien.', '', []]);
  const notes = (await s.api('GET', `/matchs/${s.id}`)).corps.notes.map((n) => [n.critere, n.niveau, n.auteur, n.raison]).sort();
  assert.deepEqual(notes, [['fautes', 3, 'propose', ''], ['lois', 2, 'propose', 'ok']]);
});

test('réponse vide ou sans rien d\'utilisable : échec expliqué', async (t) => {
  for (const vide of [{}, { debrief: ' ', reponse: '', criteres: 'x' }, { criteres: [{ critere: 'x' }] }]) {
    const s = await ouvrir(t, vide);
    const [e] = await s.demander();
    assert.deepEqual([e.etat, e.erreur], ['echec', 'la réponse est vide']);
  }
});

test('textes trop longs : coupés', async (t) => {
  const s = await ouvrir(t, { debrief: 'd'.repeat(9000), exercice: { theme: 'parole', texte: 'e'.repeat(3000) }, retenir: 'r'.repeat(900), criteres: [{ critere: 'lois', niveau: 'MS', raison: 'x'.repeat(900) }] });
  const [e] = await s.demander();
  assert.deepEqual([e.debrief.length, ...e.aGarder.map((p) => p.texte.length)], [6000, 1000, 400]);
  assert.equal((await s.api('GET', `/matchs/${s.id}`)).corps.notes[0].raison.length, 500);
});

test('échange effacé pendant la réponse : rien n\'est noté sur le match', async (t) => {
  let finir;
  const s = await ouvrir(t, () => new Promise((ok) => { finir = ok; }));
  const { corps: e } = await s.api('POST', `/claude/match-${s.id}`, { question: 'x' });
  while (!finir) await new Promise((ok) => { setTimeout(ok, 2); });
  await s.api('DELETE', `/claude/echanges/${e.id}`);
  finir({ debrief: 'Trop tard.', criteres: [{ critere: 'lois', niveau: 'MS', raison: 'x' }] });
  await new Promise((ok) => { setTimeout(ok, 20); });
  assert.deepEqual((await s.api('GET', `/claude/match-${s.id}`)).corps, []);
  assert.deepEqual((await s.api('GET', `/matchs/${s.id}`)).corps.notes, []);
});

test('rapport effacé pendant sa rédaction, match supprimé : le serveur continue', async (t) => {
  const fins = [];
  const s = await ouvrir(t, () => new Promise((ok) => { fins.push(ok); }));
  await s.api('POST', `/matchs/${s.id}/rapports`, { faits: 'x' });
  await s.api('POST', `/claude/match-${s.id}`, { question: 'x' });
  while (fins.length < 1) await new Promise((ok) => { setTimeout(ok, 2); });
  await s.api('DELETE', `/matchs/${s.id}`);
  fins[0]({ texte: 'Rapport.' });
  while (fins.length < 2) await new Promise((ok) => { setTimeout(ok, 2); });
  fins[1]({ debrief: 'x', criteres: [{ critere: 'lois', niveau: 'MS' }] });
  await new Promise((ok) => { setTimeout(ok, 20); });
  assert.deepEqual((await s.api('GET', '/matchs')).corps, []);
});

test('proposition : gardée ou écartée une seule fois', async (t) => {
  const s = await ouvrir(t, { debrief: 'Bien.', exercice: { theme: 'parole', texte: 'Parler bas' }, retenir: 'Voix posée' });
  const [e] = await s.demander();
  const traiter = (n, garder) => s.api('PUT', `/claude/echanges/${e.id}/a-garder/${n}`, { garder }).then((r) => r.status);
  assert.deepEqual([await traiter(0, true), await traiter(0, true), await traiter(1, false), await traiter(1, true), await traiter(9, true), await traiter(-1, true), await traiter('x', true)], [200, 404, 200, 404, 404, 404, 404]);
  assert.deepEqual((await s.api('GET', '/debriefs')).corps.conseils.map((c) => c.texte), ['Parler bas']);
  assert.deepEqual((await s.api('GET', '/enseignements')).corps, []);
});

test('relais : une demande à la fois, une erreur ne bloque pas la suivante, un arrêt en attente ne part pas', async () => {
  const ordre = [];
  const relais = creerRelais({ claude: { demander: async ({ n }) => { ordre.push(`début ${n}`); await new Promise((ok) => { setTimeout(ok, 5); }); ordre.push(`fin ${n}`); if (n === 1) throw new Error('panne'); return n; } } });
  const arret = new AbortController();
  const demander = (n, signal = new AbortController().signal) => relais.demander({ choix: 'claude', pourClaude: { n }, signal, onDebut: () => {} }).then((r) => r.recu, (e) => e.message);
  const toutes = [demander(1), demander(2, arret.signal), demander(3)];
  arret.abort(new Error('arrêté'));
  assert.deepEqual(await Promise.all(toutes), ['panne', 'arrêté', 3]);
  assert.deepEqual(ordre, ['début 1', 'fin 1', 'début 3', 'fin 3']);
  assert.deepEqual([relais.choisir(), relais.choisir('claude'), relais.choisir('qwen'), relais.choisir('autre'), creerRelais().choisir()], ['claude', 'claude', null, null, null]);
});

test('Ollama : injoignable, en erreur, coupé en route, réflexion retirée', async (t) => {
  let repondre;
  const o = createServer((req, res) => repondre(res)).listen(0);
  await new Promise((ok) => { o.once('listening', ok); });
  t.after(() => o.close());
  const qwen = creerRedacteur({ url: `http://localhost:${o.address().port}`, modele: 'm' });
  const essayer = (r) => { repondre = r; return qwen.demander({ consignes: '', texte: '' }).catch((e) => e.message); };
  assert.equal(await essayer((res) => res.writeHead(404).end()), 'modèle m introuvable dans Ollama');
  assert.equal(await essayer((res) => res.writeHead(500).end('panne')), 'Ollama : erreur 500');
  assert.equal(await essayer((res) => res.writeHead(500).end('{"error":"mémoire pleine"}')), 'Ollama : mémoire pleine');
  assert.equal(await essayer((res) => res.end('{"response":"a"}\n{"error":"arrêt"}\n')), 'Ollama : arrêt');
  assert.equal(await essayer((res) => res.end('{"response":"<think>hum\\nhum</think> {"}\n\n{"response":"}"}')), '{}');
  const absent = creerRedacteur({ url: 'http://localhost:1/', modele: 'm' });
  assert.equal(await absent.demander({ consignes: '', texte: '' }).catch((e) => e.message), 'Ollama ne répond pas sur le serveur');
});
