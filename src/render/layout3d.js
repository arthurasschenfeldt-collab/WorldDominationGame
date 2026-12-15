/*
 * Gemeinsame 3D-Maße des Bretts (von mehreren Render-Modulen genutzt).
 *
 * Die Spiellogik rechnet in normierten Koordinaten u, v ∈ [−1, 1]
 * (u = West → Ost, v = Nord → Süd). Hier wird daraus die 3D-Position:
 *   u → x-Achse,  v → z-Achse,  Kartenoberfläche bei y = TILE_TOP.
 */

export const BOARD_SIZE = 10.5; // Kantenlänge der Karte in 3D-Einheiten (1,5× – Gebiete wirken größer als die Figuren)
export const TILE_TOP = 0.1;    // Höhe der Kartenoberfläche
export const HALF = BOARD_SIZE / 2;

/** Normierte Kartenkoordinate → Position in der Brett-Gruppe. */
export function uvToLocal(u, v) {
  return { x: u * HALF, z: v * HALF };
}

/** Position in der Brett-Gruppe → normierte Kartenkoordinate. */
export function localToUv(x, z) {
  return { u: x / HALF, v: z / HALF };
}
