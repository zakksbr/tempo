// Heatmap : secondes passées à chaque endroit, lissées, puis colorées.
import { surTerrain } from './terrain.js';

const PIXELS_PAR_METRE = 4;
const MARGE_M = 12; // positions juste hors du terrain, pour ne pas couper le lissage
const LISSAGE_M = 3.6;

// niveau (0 à 1), rouge, vert, bleu
const COULEURS = [[0, 40, 90, 60], [0.18, 70, 150, 80], [0.38, 200, 200, 60], [0.6, 245, 160, 30], [0.82, 230, 80, 40], [1, 190, 30, 30]];
const OPACITES = [[0, 0], [0.06, 0], [0.25, 190], [1, 242]];

function interpoler(table, niveau) {
  const i = Math.max(1, table.findIndex(([n]) => n >= niveau));
  const [a, b] = [table[i - 1], table[i]];
  const part = (niveau - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * part);
}

// Couleur et opacité de chaque niveau, calculées une fois : le terrain compte plus de cent mille pixels.
const NUANCES = 256;
const TEINTES = Array.from({ length: NUANCES }, (_, i) => {
  const niveau = i / (NUANCES - 1);
  return [...interpoler(COULEURS, niveau), ...interpoler(OPACITES, niveau)];
});

// Flou gaussien d'une grille, dans un sens (pas = 1 : lignes, pas = l : colonnes).
function flouter(grille, l, h, noyau, enLigne) {
  const sortie = new Float32Array(grille.length);
  const rayon = (noyau.length - 1) / 2;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < l; x += 1) {
      const v = grille[y * l + x];
      if (v === 0) continue;
      for (let k = -rayon; k <= rayon; k += 1) {
        const [cx, cy] = enLigne ? [x + k, y] : [x, y + k];
        if (cx >= 0 && cx < l && cy >= 0 && cy < h) sortie[cy * l + cx] += v * noyau[k + rayon];
      }
    }
  }
  return sortie;
}

// `positions` : [x, y, secondes, période]. Dessine dans `canvas`, aux dimensions du terrain.
export function dessinerHeatmap(canvas, positions, terrain) {
  const l = Math.round((terrain.longueur + 2 * MARGE_M) * PIXELS_PAR_METRE);
  const h = Math.round((terrain.largeur + 2 * MARGE_M) * PIXELS_PAR_METRE);
  const grille = new Float32Array(l * h);
  for (const [x, y, duree] of positions) {
    const [long, travers] = surTerrain(terrain, x, y);
    const [px, py] = [Math.floor((long + MARGE_M) * PIXELS_PAR_METRE), Math.floor((travers + MARGE_M) * PIXELS_PAR_METRE)];
    if (px >= 0 && px < l && py >= 0 && py < h) grille[py * l + px] += duree;
  }
  const ecart = LISSAGE_M * PIXELS_PAR_METRE;
  const rayon = Math.ceil(ecart * 3);
  const noyau = Array.from({ length: 2 * rayon + 1 }, (_, i) => Math.exp(-0.5 * ((i - rayon) / ecart) ** 2));
  const lissee = flouter(flouter(grille, l, h, noyau, true), l, h, noyau, false);
  // le maximum isolé d'un arrêt prolongé n'écrase pas le reste
  const maximum = lissee.toSorted()[Math.floor(lissee.length * 0.997)] || 1;

  const [largeur, hauteur] = [Math.round(terrain.longueur * PIXELS_PAR_METRE), Math.round(terrain.largeur * PIXELS_PAR_METRE)];
  canvas.width = largeur;
  canvas.height = hauteur;
  const contexte = canvas.getContext('2d');
  const image = contexte.createImageData(largeur, hauteur);
  const marge = MARGE_M * PIXELS_PAR_METRE;
  for (let y = 0; y < hauteur; y += 1) {
    for (let x = 0; x < largeur; x += 1) {
      const niveau = Math.min(1, lissee[(y + marge) * l + x + marge] / maximum);
      const i = (y * largeur + x) * 4;
      image.data.set(TEINTES[Math.round(niveau * (NUANCES - 1))], i);
    }
  }
  contexte.putImageData(image, 0, 0);
}
