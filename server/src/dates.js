// Dates des matchs, toutes à l'heure de Paris.
// Format stocké : "2026-12-20T15:00" (sans fuseau, c'est l'heure du coup d'envoi sur place).
const FUSEAU = 'Europe/Paris';

const morceaux = new Intl.DateTimeFormat('fr-FR', {
  timeZone: FUSEAU, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

// Horodatage (secondes, comme sur la montre) -> "2026-12-20T15:00".
export function versLocal(secondes) {
  const p = Object.fromEntries(morceaux.formatToParts(new Date(secondes * 1000)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

// Horodatage (secondes) -> "16:11:50", à Paris.
export function heureLocale(secondes) {
  return new Date(secondes * 1000).toLocaleTimeString('fr-FR', { timeZone: FUSEAU, hourCycle: 'h23' });
}

// Date du jour à Paris : "2026-12-20".
export function aujourdhui(maintenant = new Date()) {
  return versLocal(Math.floor(maintenant.getTime() / 1000)).slice(0, 10);
}

const jours = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

// "2026-12-20T15:00" -> { jour: "dim. 20/12", heure: "15:00" } (affichage sur la montre).
export function libelles(date) {
  const [j, h] = date.split('T');
  const [a, m, d] = j.split('-').map(Number);
  const semaine = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  return { jour: `${jours[semaine]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`, heure: h };
}

// Horodatage actuel au format ISO, pour les colonnes cree_le, recu_le…
export function horodatage() {
  return new Date().toISOString();
}
