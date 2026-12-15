/*
 * Gemeinsame 3D-Maße des Bretts (von mehreren Render-Modulen genutzt).
 *
 * Koordinaten in der Brett-Gruppe:
 *   Spalte x → 3D-Achse x (links → rechts)
 *   Zeile  y → 3D-Achse z (hinten → vorne)
 *   Oberfläche der Felder bei y = TILE_TOP
 */

export const TILE = 1;          // Kantenlänge eines Gebiets
export const TILE_GAP = 0.06;   // Fuge zwischen Feldern
export const TILE_HEIGHT = 0.12;
export const TILE_TOP = 0.1;    // Oberkante der Felder

/** Mittelpunkt eines Feldes in Brett-Koordinaten. */
export function tileCenter(x, y, gridSize) {
  const half = (gridSize * TILE) / 2;
  return { x: -half + TILE / 2 + x * TILE, z: -half + TILE / 2 + y * TILE };
}

/** Umkehrung: Brett-Koordinate → Feld (oder null außerhalb). */
export function cellAt(localX, localZ, gridSize) {
  const half = (gridSize * TILE) / 2;
  const x = Math.floor((localX + half) / TILE);
  const y = Math.floor((localZ + half) / TILE);
  if (x < 0 || y < 0 || x >= gridSize || y >= gridSize) return null;
  return { x, y };
}
