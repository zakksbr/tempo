// Lecture d'un fichier Garmin (.tcx ou .gpx) et calculs physiques, sans dépendance.
// Tout est calculé ici, à partir des points GPS : même fichier, mêmes résultats.
//
// Point : { t: secondes Unix, lat, lon, fc: battements/min ou null, v: m/s, d: mètres cumulés }

const RAYON_TERRE = 6371000;
const rad = (degres) => (degres * Math.PI) / 180;

// Seuils des analyses d'arbitrage, en km/h.
export const COURSE_RAPIDE = 15;
export const HAUTE_INTENSITE = 18;
const TRANCHE_MIN = 5;
const COULOIR_CENTRAL = 1 / 3; // tiers central de la largeur

// ---- Lecture du fichier ----

const nombre = (bloc, motif) => {
  const x = bloc.match(motif);
  return x ? Number(x[1]) : null;
};

function pointsTcx(texte) {
  return [...texte.matchAll(/<Trackpoint>([\s\S]*?)<\/Trackpoint>/g)].map(([, b]) => ({
    t: Date.parse(b.match(/<Time>([^<]+)/)?.[1]) / 1000,
    lat: nombre(b, /<LatitudeDegrees>([^<]+)/),
    lon: nombre(b, /<LongitudeDegrees>([^<]+)/),
    fc: nombre(b, /<HeartRateBpm[^>]*>\s*<Value>(\d+)/),
    v: nombre(b, /<(?:\w+:)?Speed>([^<]+)/),
    d: nombre(b, /<DistanceMeters>([^<]+)/),
  }));
}

function pointsGpx(texte) {
  return [...texte.matchAll(/<trkpt([^>]*)>([\s\S]*?)<\/trkpt>/g)].map(([, attributs, b]) => ({
    t: Date.parse(b.match(/<time>([^<]+)/)?.[1]) / 1000,
    lat: nombre(attributs, /lat="([^"]+)"/),
    lon: nombre(attributs, /lon="([^"]+)"/),
    fc: nombre(b, /<(?:\w+:)?hr>(\d+)/),
    v: null,
    d: null,
  }));
}

function distance(a, b) {
  const x = rad(b.lon - a.lon) * Math.cos(rad((a.lat + b.lat) / 2));
  return RAYON_TERRE * Math.hypot(x, rad(b.lat - a.lat));
}

// Renvoie { points, tours } ou null si le fichier ne contient pas de tracé.
// `tours` : débuts de tour, en secondes Unix.
export function lireTrace(texte) {
  const bruts = texte.includes('<Trackpoint>') ? pointsTcx(texte) : pointsGpx(texte);
  const points = bruts.filter((p) => Number.isFinite(p.t) && Number.isFinite(p.lat) && Number.isFinite(p.lon) && p.lat !== null && p.lon !== null);
  if (points.length < 2) return null;
  points.sort((a, b) => a.t - b.t);
  // vitesse et distance absentes (GPX) : déduites des positions
  points.forEach((p, i) => {
    const avant = points[i - 1];
    const pas = avant ? distance(avant, p) : 0;
    p.d ??= (avant?.d ?? 0) + pas;
    p.v ??= avant && p.t > avant.t ? pas / (p.t - avant.t) : 0;
  });
  const tours = [...texte.matchAll(/<Lap StartTime="([^"]+)"/g)].map(([, d]) => Date.parse(d) / 1000);
  return { points, tours };
}

// ---- Périodes de jeu ----

// Périodes de la montre si elle a envoyé le match, sinon les tours du fichier, sinon tout.
export function periodesParDefaut(cr, tours, points) {
  const debut = points[0].t;
  const fin = points.at(-1).t;
  const montre = (cr?.periodes ?? []).filter((p) => p.fin != null && p.fin > debut && p.debut < fin);
  if (montre.length > 0) return montre.map((p) => ({ debut: Math.max(p.debut, debut), fin: Math.min(p.fin, fin) }));
  const bornes = [...tours.filter((t) => t < fin), fin];
  const longues = bornes.slice(0, -1).map((t, i) => ({ debut: t, fin: bornes[i + 1] })).filter((p) => p.fin - p.debut > 20 * 60);
  return longues.length > 0 ? longues : [{ debut, fin }];
}

// ---- Positions et terrain ----

// Repère local en mètres autour du premier point : x vers l'est, y vers le nord.
export function reperer(points) {
  const { lat, lon } = points[0];
  const parDegre = rad(1) * RAYON_TERRE;
  return {
    origine: { lat, lon },
    versMetres: (p) => ({ x: (p.lon - lon) * parDegre * Math.cos(rad(lat)), y: (p.lat - lat) * parDegre }),
  };
}

function etendue(valeurs) {
  const v = valeurs.toSorted((a, b) => a - b);
  const bas = v[Math.floor(v.length * 0.01)];
  const haut = v[Math.floor((v.length - 1) * 0.99)];
  return { milieu: (bas + haut) / 2, taille: haut - bas };
}

// Terrain estimé : centré sur les positions en jeu, tourné dans le sens où elles
// s'étirent le plus. À corriger dans le dashboard si l'orientation est fausse.
// `angle` : direction de la longueur, en degrés depuis l'est vers le nord.
export function terrainEstime(positions) {
  const selon = (angle) => {
    const [c, s] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
    return { long: etendue(positions.map((p) => p.x * c + p.y * s)), large: etendue(positions.map((p) => p.y * c - p.x * s)), c, s };
  };
  let angle = 0;
  let meilleur = -Infinity;
  for (let a = 0; a < 180; a += 5) {
    const { long, large } = selon(a);
    if (long.taille - large.taille > meilleur) {
      meilleur = long.taille - large.taille;
      angle = a;
    }
  }
  const { long, large, c, s } = selon(angle);
  const petit = long.taille < 65; // football à 8
  return {
    x: long.milieu * c - large.milieu * s,
    y: long.milieu * s + large.milieu * c,
    angle,
    longueur: petit ? Math.round(long.taille + 8) : 105,
    largeur: petit ? Math.round(large.taille + 8) : 68,
  };
}

// Position en mètres -> position sur le terrain : [le long, en travers], [0, 0] dans un coin.
export function surTerrain(terrain, { x, y }) {
  const [c, s] = [Math.cos(rad(terrain.angle)), Math.sin(rad(terrain.angle))];
  const [dx, dy] = [x - terrain.x, y - terrain.y];
  return [dx * c + dy * s + terrain.longueur / 2, terrain.largeur / 2 - (dy * c - dx * s)];
}

// ---- Calculs ----

// Mètres parcourus au-dessus d'un seuil (m/s) entre deux points, la vitesse variant
// régulièrement de l'un à l'autre.
export function metresAuDessus(a, b, seuil) {
  const dt = b.t - a.t;
  const [lent, rapide] = a.v < b.v ? [a.v, b.v] : [b.v, a.v];
  if (rapide < seuil || dt <= 0) return 0;
  if (lent >= seuil) return ((lent + rapide) / 2) * dt;
  return (dt * (rapide - seuil) / (rapide - lent)) * ((seuil + rapide) / 2);
}

const somme = (valeurs) => valeurs.reduce((t, v) => t + v, 0);
const segments = (points) => points.slice(1).map((p, i) => [points[i], p]);
const auDessus = (points, kmh) => somme(segments(points).map(([a, b]) => metresAuDessus(a, b, kmh / 3.6)));

// Suites d'au moins deux points au-dessus de 15 km/h, avec le point d'avant et celui d'après.
function coursesRapides(points) {
  const courses = [];
  let debut = -1;
  points.forEach((p, i) => {
    const rapide = p.v * 3.6 >= COURSE_RAPIDE;
    if (rapide && debut < 0) debut = i;
    if (debut >= 0 && (!rapide || i === points.length - 1)) {
      const fin = rapide ? i : i - 1;
      if (fin > debut) courses.push(points.slice(Math.max(0, debut - 1), fin + 2));
      debut = -1;
    }
  });
  return courses;
}

const vitesseMax = (points) => points.reduce((m, p) => Math.max(m, p.v), 0) * 3.6;
const arrondi = (n, decimales = 0) => Number(n.toFixed(decimales));

function resumer(points) {
  const fc = points.map((p) => p.fc).filter(Boolean);
  return {
    distance: arrondi(points.at(-1).d - points[0].d),
    hauteIntensite: arrondi(auDessus(points, HAUTE_INTENSITE)),
    courses: coursesRapides(points).length,
    vitesseMax: arrondi(vitesseMax(points), 1),
    fcMoyenne: fc.length ? arrondi(somme(fc) / fc.length) : null,
    fcMax: fc.length ? Math.max(...fc) : null,
  };
}

function reunir(resumes, points) {
  const total = (cle) => somme(resumes.map((r) => r[cle]));
  const fc = points.flat().map((p) => p.fc).filter(Boolean);
  return {
    distance: total('distance'), hauteIntensite: total('hauteIntensite'), courses: total('courses'),
    vitesseMax: Math.max(...resumes.map((r) => r.vitesseMax)),
    fcMoyenne: fc.length ? arrondi(somme(fc) / fc.length) : null,
    fcMax: fc.length ? Math.max(...fc) : null,
  };
}

// Secondes passées à chaque point (un trou dans l'enregistrement ne compte pas).
const duree = (points, i) => (i + 1 < points.length ? Math.min(points[i + 1].t - points[i].t, 6) : 0);

function partCouloirCentral(points, places, terrain) {
  let central = 0;
  let total = 0;
  points.forEach((p, i) => {
    const [, travers] = surTerrain(terrain, places[i]);
    const dt = duree(points, i);
    total += dt;
    if (Math.abs(travers - terrain.largeur / 2) < (terrain.largeur * COULOIR_CENTRAL) / 2) central += dt;
  });
  return total > 0 ? Math.round((100 * central) / total) : null;
}

// Analyse complète. `terrain` null : estimé. `minutesParPeriode` : 45, 40...
export function analyser({ points, periodes, terrain, minutesParPeriode }) {
  const { origine, versMetres } = reperer(points);
  const enJeu = periodes.map((p) => points.filter((x) => x.t >= p.debut && x.t <= p.fin)).map((l) => (l.length > 1 ? l : null));
  const gardees = enJeu.map((l, i) => ({ l, i })).filter(({ l }) => l);
  if (gardees.length === 0) return null;
  const places = gardees.map(({ l }) => l.map(versMetres));
  const terrainRetenu = terrain ?? terrainEstime(places.flat());
  const resumes = gardees.map(({ l }, k) => ({ ...resumer(l), couloirCentral: partCouloirCentral(l, places[k], terrainRetenu) }));
  const minute = (i, t) => i * minutesParPeriode + Math.floor((t - periodes[i].debut) / 60) + 1;
  const metre = (n) => arrondi(n, 1);

  return {
    origine,
    terrain: terrainRetenu,
    terrainEstime: terrain == null,
    parPeriode: resumes,
    total: {
      ...reunir(resumes, gardees.map(({ l }) => l)),
      couloirCentral: partCouloirCentral(gardees.flatMap(({ l }) => l), places.flat(), terrainRetenu),
    },
    // [x, y, secondes, période]
    positions: gardees.flatMap(({ l, i }, k) => l.map((p, n) => [metre(places[k][n].x), metre(places[k][n].y), duree(l, n), i])),
    courses: gardees.flatMap(({ l, i }) => coursesRapides(l).map((c) => ({
      periode: i, minute: minute(i, c[0].t), vitesse: arrondi(vitesseMax(c), 1),
      trace: c.map(versMetres).map(({ x, y }) => [metre(x), metre(y)]),
    }))),
    // mètres au-dessus de 15 km/h, par tranche de 5 minutes
    tranches: gardees.flatMap(({ l, i }) => {
      const n = Math.ceil((l.at(-1).t - periodes[i].debut) / (60 * TRANCHE_MIN));
      return Array.from({ length: n }, (_, k) => {
        const [de, a] = [periodes[i].debut + k * 60 * TRANCHE_MIN, periodes[i].debut + (k + 1) * 60 * TRANCHE_MIN];
        return { periode: i, minute: i * minutesParPeriode + k * TRANCHE_MIN, metres: arrondi(auDessus(l.filter((p) => p.t >= de && p.t <= a), COURSE_RAPIDE)) };
      });
    }),
  };
}

// Où se trouvait l'arbitre à un instant donné, ou null si la montre n'a rien enregistré à 15 s près.
export function placeA(points, t) {
  const proche = points.reduce((m, p) => (Math.abs(p.t - t) < Math.abs(m.t - t) ? p : m));
  if (Math.abs(proche.t - t) > 15) return null;
  const { x, y } = reperer(points).versMetres(proche);
  return [arrondi(x, 1), arrondi(y, 1)];
}
