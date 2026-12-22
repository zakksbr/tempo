// Géométrie du terrain, comme dans server/src/gps.js.
// Terrain : { x, y } centre en mètres (est, nord), `angle` de la longueur en degrés
// depuis l'est, `longueur`, `largeur`. Dessiné longueur à l'horizontale.
const rad = (degres) => (degres * Math.PI) / 180;

// Mètres (est, nord) -> [le long, en travers] depuis le coin en haut à gauche du dessin.
export function surTerrain(terrain, x, y) {
  const [c, s] = [Math.cos(rad(terrain.angle)), Math.sin(rad(terrain.angle))];
  const [dx, dy] = [x - terrain.x, y - terrain.y];
  return [dx * c + dy * s + terrain.longueur / 2, terrain.largeur / 2 - (dy * c - dx * s)];
}

// Terrain déplacé de `long` mètres vers la droite du dessin et `travers` vers le haut.
export function deplacer(terrain, long, travers) {
  const [c, s] = [Math.cos(rad(terrain.angle)), Math.sin(rad(terrain.angle))];
  return { ...terrain, x: terrain.x + long * c - travers * s, y: terrain.y + long * s + travers * c };
}

const DIRECTIONS = ['est', 'nord-est', 'nord', 'nord-ouest', 'ouest', 'sud-ouest', 'sud', 'sud-est'];

// Direction de la droite du dessin.
export function directionDroite(terrain) {
  return DIRECTIONS[Math.round((((terrain.angle % 360) + 360) % 360) / 45) % 8];
}
