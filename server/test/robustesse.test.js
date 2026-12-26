// Ce qui arrive de travers : demandes illisibles, comptes rendus abîmés, valeurs absurdes.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { proteger } from '../src/acces.js';
import { FICHE, compteRendu, demarrer } from '../essai.js';

let s;
before(async () => { s = await demarrer(); });
after(() => s.fermer());

test('demande illisible ou trop grosse : refusée en JSON, sans erreur du serveur', async () => {
  assert.deepEqual(await s.api('POST', '/matchs', '{cassé'), { status: 400, corps: { erreur: 'demande illisible' } });
  assert.deepEqual(await s.api('POST', '/matchs', { notes: 'a'.repeat(1_200_000) }), { status: 413, corps: { erreur: 'envoi trop volumineux' } });
  assert.deepEqual(await s.api('GET', '/nulle-part'), { status: 404, corps: { erreur: 'adresse inconnue' } });
  assert.equal((await s.api('PATCH', '/matchs')).status, 404);
});

test('demande illisible à la connexion : refusée en JSON aussi', async (t) => {
  const p = await demarrer({ enveloppe: proteger });
  t.after(p.fermer);
  assert.deepEqual(await p.api('POST', '/connexion', '{cassé'), { status: 400, corps: { erreur: 'demande illisible' } });
  assert.equal((await p.api('POST', '/compte', { nom: 'a'.repeat(20_000) })).status, 413);
});

const ABIMES = {
  'journal qui n\'est pas une liste': { journal: {} },
  'événement vide': { journal: [null] },
  'périodes en texte': { periodes: 'x' },
  'période vide': { periodes: [null] },
  'sprints en texte': { sprints: 'a' },
  'tirs au but sans tirs': { tab: { premier: 0 } },
  'début absurde': { debut: 1e18 },
  'début négatif': { debut: -1 },
  'début en texte': { debut: '1768053600' },
  'équipe absente': { equipes: ['AUR'] },
  'équipe sans nom': { equipes: [null, 'BRU'] },
};
for (const [nom, abime] of Object.entries(ABIMES)) {
  test(`compte rendu abîmé (${nom}) : refusé, aucun match créé`, async () => {
    const avant = (await s.api('GET', '/matchs')).corps.length;
    assert.deepEqual(await s.api('POST', '/montre/comptes-rendus', compteRendu(abime)), { status: 400, corps: { erreur: 'compte rendu incomplet' } });
    const { status, corps } = await s.api('GET', '/matchs');
    assert.deepEqual([status, corps.length], [200, avant]);
  });
}

test('compte rendu réduit au minimum : accepté et lisible partout', async () => {
  const { corps: { id } } = await s.api('POST', '/montre/comptes-rendus', { debut: 1_768_100_000, equipes: ['AUR', ''] });
  const { corps } = await s.api('GET', `/matchs/${id}`);
  assert.deepEqual(corps.score, [0, 0]);
  assert.deepEqual(corps.compteRendu.timeline, []);
  assert.equal((await s.api('GET', `/matchs/${id}/export`)).status, 200);
  assert.equal((await s.api('GET', `/matchs/${id}/physique`)).corps, null);
});

test('événement sans minute ni équipe : affiché sans « undefined »', async () => {
  const { corps: { id } } = await s.api('POST', '/montre/comptes-rendus', compteRendu({ debut: 1_768_200_000, journal: [{ type: 'but' }, { type: 'carton', c: 'J' }, { type: 'inconnu' }] }));
  const { corps } = await s.api('GET', `/matchs/${id}`);
  assert.equal(JSON.stringify(corps.compteRendu.timeline).includes('undefined'), false);
  assert.equal((await s.api('GET', `/matchs/${id}/export`)).corps.includes('undefined'), false);
});

test('export : abréviation hors de l\'alphabet latin ou avec un guillemet', async () => {
  let debut = 1_768_300_000;
  for (const nom of ['ŒUF', 'A"B', 'A/B', '東京', 'É-T']) {
    const { corps: m } = await s.api('POST', '/matchs', { ...FICHE, equipe_dom: nom });
    debut += 1;
    await s.api('POST', '/montre/comptes-rendus', compteRendu({ matchId: m.id, debut }));
    const r = await s.brut('GET', `/api/matchs/${m.id}/export`);
    assert.equal(r.status, 200, nom);
    assert.match(r.headers.get('content-disposition'), /^attachment; filename=/);
    assert.ok((await r.text()).startsWith(`# ${nom}`));
  }
});

test('identifiants farfelus : introuvables', async () => {
  for (const id of ['abc', '-1', '0', '1.5', '99999999999999999999', '%00', '1%20OR%201=1']) {
    assert.equal((await s.api('GET', `/matchs/${id}`)).status, 404, id);
    assert.equal((await s.api('GET', `/matchs/${id}/physique`)).status, 404, id);
  }
});

// Chaque route, avec des corps absurdes : elle peut refuser, jamais tomber.
test('aucune route ne tombe, quel que soit le corps reçu', async (t) => {
  const muet = t.mock.method(console, 'error', () => {});
  const { corps: m } = await s.api('POST', '/matchs', FICHE);
  await s.api('POST', '/montre/comptes-rendus', compteRendu({ matchId: m.id, debut: 1_768_400_000 }));
  const { corps: c } = await s.api('POST', '/conseils', { theme: 'parole', type: 'conseil', texte: 'x' });
  const { corps: f } = await s.api('POST', '/fiches', { rubrique: 'loi', groupe: 'g', titre: 't', texte: 'x' });
  const { corps: q } = await s.api('POST', '/quiz', { theme: 't', question: 'q ?', choix: ['a', 'b'], explication: 'e', source: 's' });
  const routes = [
    ['POST', '/matchs'], ['PUT', `/matchs/${m.id}`], ['PUT', `/matchs/${m.id}/bilan`], ['POST', '/montre/comptes-rendus'],
    ['PUT', `/matchs/${m.id}/debrief/parole`], ['PUT', `/matchs/${m.id}/notes/lois`], ['POST', `/matchs/${m.id}/ajouts`],
    ['POST', '/conseils'], ['PUT', `/conseils/${c.id}`], ['POST', `/matchs/${m.id}/evenements`], ['PUT', `/matchs/${m.id}/evenements/1`],
    ['DELETE', `/matchs/${m.id}/evenements/99`], ['PUT', `/matchs/${m.id}/trace`], ['PUT', `/matchs/${m.id}/trace/reglages`],
    ['POST', `/matchs/${m.id}/rapports`], ['PUT', '/rapports/1'], ['POST', '/rapports/1/relancer'], ['POST', '/claude/saison'], ['POST', `/claude/match-${m.id}`],
    ['PUT', '/claude/echanges/1/a-garder/0'], ['POST', `/matchs/${m.id}/debrief`], ['POST', `/matchs/${m.id}/valider`], ['POST', '/enseignements'], ['POST', '/exemples'],
    ['POST', '/fiches'], ['PUT', `/fiches/${f.id}`], ['PUT', `/matchs/${m.id}/preparation`], ['POST', '/quiz'], ['POST', `/quiz/${q.id}/reponses`],
    ['POST', '/echeances'], ['PUT', '/echeances/1'],
  ];
  const valeurs = [null, true, 0, -1, 1e308, '', 'x', '\u0000', '😀'.repeat(50), [], [null], {}, { a: { b: 1 } }];
  const cles = ['date', 'titre', 'equipe_dom', 'bilan', 'ressenti', 'niveau', 'auteur', 'raison', 'theme', 'type', 'texte', 'fait', 'eq', 'num', 'min', 'c', 'motif', 'periodes', 'terrain',
    'faits', 'evenement', 'choix', 'question', 'debrief', 'criteres', 'exercice', 'retenir', 'constat', 'note', 'rubrique', 'groupe', 'ordre', 'etape', 'video', 'juste', 'choisi', 'garder', 'debut', 'equipes', 'journal'];
  for (const [methode, chemin] of routes) {
    for (const corps of [undefined, [], ...valeurs.map((v) => Object.fromEntries(cles.map((cle) => [cle, v])))]) {
      const { status } = await s.api(methode, chemin, corps);
      assert.ok(status < 500 || status === 503, `${methode} ${chemin} ${JSON.stringify(corps)?.slice(0, 80)} : ${status}`);
    }
  }
  assert.equal(muet.mock.callCount(), 0);
  for (const chemin of ['/matchs', `/matchs/${m.id}`, `/matchs/${m.id}/export`, '/debriefs', '/progres', '/accueil', '/quiz', '/fiches', '/montre/matchs', '/montre']) {
    assert.equal((await s.api('GET', chemin)).status, 200, chemin);
  }
});
