/*
 * Vorschau-Zustand für Meilenstein 2 (noch KEINE echte Spiellogik).
 *
 * Der Zustand ist reines JSON und hat schon die Form, die die Spiellogik
 * ab Meilenstein 3 nutzen wird. Alle Funktionen hier geben einen NEUEN
 * Zustand zurück und verändern den alten nicht.
 *
 * Tile-Felder:
 *   owner    Zivilisations-id oder null (neutral)
 *   troops   Truppen auf dem Feld (0 erlaubt)
 *   resting  davon ruhende Truppen (Ruhe-Regel, Schlafsymbol)
 *   capital  Hauptstadt?
 *   fort     steht hier ein Fort?
 */
import { CIVILIZATIONS } from './civilizations.js';
import { createMapLayout, cellFromCorner, tileId } from './map.js';
import { mulberry32, randInt } from './rng.js';

/** Testfelder für das Schlafsymbol: das Feld direkt neben jeder Hauptstadt. */
function sleepTestTiles(gridSize) {
  return CIVILIZATIONS.map((civ) => {
    const c = cellFromCorner(civ.corner, 1, 0, gridSize);
    return tileId(c.x, c.y, gridSize);
  });
}

/** Demo-Fort: das Startfeld diagonal zur Hauptstadt (echte Platzierung ab M4). */
function demoFortTiles(gridSize) {
  return CIVILIZATIONS.map((civ) => {
    const c = cellFromCorner(civ.corner, 1, 1, gridSize);
    return tileId(c.x, c.y, gridSize);
  });
}

export function createDemoState(config, seed = config.defaultSeed) {
  const layout = createMapLayout(config);
  const rng = mulberry32(seed);
  const forts = new Set(demoFortTiles(config.gridSize));
  const sleepTiles = sleepTestTiles(config.gridSize);

  const tiles = layout.tiles.map((t) => {
    const owner = t.region === 'neutral' ? null : t.region;
    const troops = owner
      ? config.startTroopsPerTile + randInt(rng, 0, 4) // etwas Abwechslung für die Vorschau
      : randInt(rng, 0, config.neutralStartTroops + 2);
    return {
      id: t.id, x: t.x, y: t.y,
      region: t.region,
      owner,
      troops,
      resting: 0,
      capital: t.capital,
      fort: forts.has(t.id),
    };
  });

  let state = { version: 1, demo: true, seed, gridSize: config.gridSize, tiles, sleepTestTiles: sleepTiles };
  state = setResting(state, sleepTiles, true); // Schlafsymbol direkt sichtbar
  return state;
}

/** Ruhe-Zustand für mehrere Felder setzen (alle Truppen ruhen bzw. keine). */
export function setResting(state, ids, on) {
  const set = new Set(ids);
  return {
    ...state,
    tiles: state.tiles.map((t) => (set.has(t.id) ? { ...t, resting: on ? t.troops : 0 } : t)),
  };
}

/** Ruhe auf einem Feld umschalten. */
export function toggleResting(state, id) {
  const t = state.tiles[id];
  return setResting(state, [id], !(t.resting > 0));
}

/** Truppen auf einem Feld ändern (nie unter 0, max. 999). */
export function adjustTroops(state, id, delta) {
  return {
    ...state,
    tiles: state.tiles.map((t) => {
      if (t.id !== id) return t;
      const troops = Math.max(0, Math.min(999, t.troops + delta));
      // ruhende Truppen können nicht mehr sein als vorhandene; ruhte das Feld, ruhen neue mit
      const resting = t.resting > 0 ? troops : 0;
      return { ...t, troops, resting };
    }),
  };
}

/** Sind die Schlaf-Testfelder gerade alle im Ruhe-Zustand? */
export function sleepTestActive(state) {
  return state.sleepTestTiles.every((id) => state.tiles[id].resting > 0);
}
