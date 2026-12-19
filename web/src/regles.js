// Listes partagées avec le serveur (server/src/regles.js) et la montre.
export const PALETTE = ['#2F80ED', '#EB5757', '#27AE60', '#F2C94C', '#F2994A', '#FFFFFF', '#9B51E0', '#828282'];
export const NOMS_COULEURS = ['Bleu', 'Rouge', 'Vert', 'Jaune', 'Orange', 'Blanc', 'Violet', 'Gris'];
export const CATEGORIES = ['U15 et moins', 'U17', 'U19', 'Seniors'];
export const COMPETITIONS = ['Championnat', 'Coupe · prol.', 'Coupe · t.a.b.'];
export const ROLES = ['Central', 'Assistant'];

export function dureeParDefaut(categorie) {
  return categorie === 0 ? 40 : 45;
}

const jours = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const joursLongs = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

function decouper(date) {
  const [j, h] = date.split('T');
  const [a, m, d] = j.split('-').map(Number);
  return { a, m, d, h, semaine: new Date(Date.UTC(a, m - 1, d)).getUTCDay() };
}

// "2026-12-20T15:00" -> "dim. 20/12"
export function jourCourt(date) {
  const x = decouper(date);
  return `${jours[x.semaine]} ${String(x.d).padStart(2, '0')}/${String(x.m).padStart(2, '0')}`;
}

// "2026-12-20T15:00" -> "Dimanche 20 décembre · 15:00"
export function dateLongue(date) {
  const x = decouper(date);
  return `${joursLongs[x.semaine]} ${x.d} ${mois[x.m - 1]} · ${x.h}`;
}

export function heure(date) {
  return date.split('T')[1];
}

// ISO -> "19/12 · 19:58"
export function horodatageCourt(iso) {
  if (!iso) return 'jamais';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}
