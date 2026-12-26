// Heure de Paris, quels que soient l'heure du serveur et le changement d'heure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aujourdhui, heureLocale, libelles, versLocal } from '../src/dates.js';
import { attendreLaReponse, demarrer } from '../essai.js';

const unix = (iso) => Date.parse(iso) / 1000;

test('changement d\'heure : une heure sautée au printemps, répétée à l\'automne', () => {
  assert.deepEqual([versLocal(unix('2026-03-29T00:59:00Z')), versLocal(unix('2026-03-29T01:00:00Z'))], ['2026-03-29T01:59', '2026-03-29T03:00']);
  assert.deepEqual([versLocal(unix('2026-10-25T00:30:00Z')), versLocal(unix('2026-10-25T01:30:00Z'))], ['2026-10-25T02:30', '2026-10-25T02:30']);
});

test('minuit s\'écrit 00:00, et le jour est celui de Paris', () => {
  assert.equal(versLocal(unix('2026-12-31T23:00:00Z')), '2027-01-01T00:00');
  assert.equal(heureLocale(unix('2026-12-31T23:00:05Z')), '00:00:05');
  assert.equal(aujourdhui(new Date('2026-12-25T23:30:00Z')), '2026-12-26');
  assert.equal(aujourdhui(new Date('2026-07-01T21:59:59Z')), '2026-07-01');
});

test('libellé de la montre : le bon jour de la semaine, 29 février compris', () => {
  assert.deepEqual(libelles('2028-02-29T09:05'), { jour: 'mar. 29/02', heure: '09:05' });
  assert.deepEqual(libelles('2026-12-27T15:00'), { jour: 'dim. 27/12', heure: '15:00' });
});

test('point sur la saison après minuit : la date donnée à Claude est celle de Paris', async (t) => {
  let recu;
  const s = await demarrer({ claude: { demander: async (d) => { recu = d; return { reponse: 'Bien.' }; } } });
  t.after(s.fermer);
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-25T23:30:00Z') });
  await s.api('POST', '/claude/saison', { question: 'Où en suis-je ?' });
  await attendreLaReponse(s, 'saison');
  assert.match(recu.texte, /Nous sommes le 2026-12-26\./);
});
