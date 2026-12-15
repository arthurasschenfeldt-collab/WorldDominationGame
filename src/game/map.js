/*
 * Karten-Aufbau (reine Daten): welches Feld gehört zu welcher Startregion,
 * wo liegen die Hauptstädte. Keine Grafik, kein DOM.
 *
 * Feld-Nummer: id = y * gridSize + x   (x = Spalte, y = Zeile, 0 = oben links)
 */
import { CIVILIZATIONS } from './civilizations.js';

/** Koordinate der Ecke für 'nw' | 'ne' | 'sw' | 'se'. */
export function cornerCell(corner, gridSize) {
  const max = gridSize - 1;
  return {
    x: corner.endsWith('w') ? 0 : max,
    y: corner.startsWith('n') ? 0 : max,
  };
}

/**
 * Richtung von der Ecke ins Brett hinein (+1 oder −1 je Achse).
 * Damit lassen sich Startfelder relativ zur Ecke beschreiben.
 */
export function inwardDir(corner) {
  return { dx: corner.endsWith('w') ? 1 : -1, dy: corner.startsWith('n') ? 1 : -1 };
}

/** Feld relativ zur Ecke einer Zivilisation: (0,0) = Hauptstadt, (1,0) = daneben usw. */
export function cellFromCorner(corner, ox, oy, gridSize) {
  const c = cornerCell(corner, gridSize);
  const d = inwardDir(corner);
  return { x: c.x + d.dx * ox, y: c.y + d.dy * oy };
}

export function tileId(x, y, gridSize) {
  return y * gridSize + x;
}

/** Lesbarer Feldname wie beim Schach: Spalte A–G, Zeile 1–7 → z. B. "B3". */
export function tileName(x, y) {
  return String.fromCharCode(65 + x) + (y + 1);
}

/** Nachbarfelder (nur horizontal/vertikal). */
export function neighbors(id, gridSize) {
  const x = id % gridSize;
  const y = Math.floor(id / gridSize);
  const out = [];
  if (x > 0) out.push(id - 1);
  if (x < gridSize - 1) out.push(id + 1);
  if (y > 0) out.push(id - gridSize);
  if (y < gridSize - 1) out.push(id + gridSize);
  return out;
}

/**
 * Grundaufbau der Karte.
 * @returns {{ gridSize: number, tiles: Array<{id, x, y, region: string, capital: boolean}> }}
 *   region = id der Zivilisation (Startgebiet) oder 'neutral'
 */
export function createMapLayout(config) {
  const n = config.gridSize;
  const tiles = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      tiles.push({ id: tileId(x, y, n), x, y, region: 'neutral', capital: false });
    }
  }
  for (const civ of CIVILIZATIONS) {
    for (let oy = 0; oy < config.startAreaSize; oy++) {
      for (let ox = 0; ox < config.startAreaSize; ox++) {
        const c = cellFromCorner(civ.corner, ox, oy, n);
        const t = tiles[tileId(c.x, c.y, n)];
        t.region = civ.id;
        t.capital = ox === 0 && oy === 0; // Hauptstadt = äußerstes Eckfeld
      }
    }
  }
  return { gridSize: n, tiles };
}
