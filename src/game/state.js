/*
 * Spielzustand (reines JSON) und Spielaufbau.
 *
 * Aufbau des Zustands:
 * {
 *   version, seed, round, phase: 'setup' | 'planning' | 'over',
 *   players:     [{ id, alive, fortsToPlace }],
 *   map:         { mapSeed, territories: [{ id, name, neighbors, area, production,
 *                  anchor, homeOf, capitalOf, cls }] }       ← ändert sich nie
 *   territories: [{ id, owner, troops, resting, fort }]      ← ändert sich jede Runde
 *                troops = bewegliche Truppen; Forts/Hauptstadt haben zusätzlich eine
 *                feste Grundstärke (siehe defenseOf)
 *   winner, eliminated: [{ player, by, round }]
 *   routes:      [{ playerId, at, troops, path }]  laufende Mehr-Felder-Routen (siehe routes.js)
 * }
 *
 * Alle Funktionen geben einen NEUEN Zustand zurück (der alte bleibt unverändert).
 */
import { CIVILIZATIONS } from './civilizations.js';
import { generateMap } from './mapgen.js';
import { mulberry32 } from './rng.js';

/** Tiefe Kopie eines JSON-Zustands. */
export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

/** Produktion je Gebiet: Hauptstadt fest, große Gebiete mehr. */
function productionFor(t, medianArea, config) {
  if (t.capitalOf) return config.capitalProduction;
  return t.area >= medianArea * config.largeAreaFactor ? config.productionLarge : config.productionBase;
}

/**
 * Statische Kartendaten für den Zustand (ohne große Raster).
 * Wird auch von der Grafik genutzt, die zusätzlich generateMap() für die Formen aufruft.
 */
export function buildMapData(config) {
  const gen = generateMap(config);
  const areas = gen.territories.map((t) => t.area).sort((a, b) => a - b);
  const median = areas[Math.floor(areas.length / 2)];
  return {
    mapSeed: config.mapSeed,
    territories: gen.territories.map((t) => ({
      id: t.id,
      name: t.name,
      neighbors: t.neighbors,
      area: Math.round(t.area * 10000) / 10000,
      production: productionFor(t, median, config),
      anchor: t.anchor,
      homeOf: t.homeOf,
      capitalOf: t.capitalOf,
      cls: t.cls,
    })),
  };
}

/**
 * Startzustand: jede Zivilisation besitzt ihre Base (7 Gebiete),
 * die Mitte ist neutral (meist 0 Truppen, vereinzelt schwache).
 * Danach folgt die Fort-Platzierung (phase 'setup').
 */
export function createInitialState(config, seed = config.defaultSeed) {
  const map = buildMapData(config);

  // Start-Truppen: Hauptstadt fest, Rest gleichmäßig (feste Reihenfolge → für alle gleich)
  const territories = map.territories.map((t) => ({
    id: t.id, owner: t.homeOf, troops: 0, resting: 0, fort: false,
  }));
  for (const civ of CIVILIZATIONS) {
    const base = map.territories
      .filter((t) => t.homeOf === civ.id)
      .sort((a, b) => a.cls - b.cls);
    const capital = base.find((t) => t.capitalOf);
    territories[capital.id].troops = config.capitalStartTroops;
    const others = base.filter((t) => !t.capitalOf);
    const rest = config.startTroopsTotal - config.capitalStartTroops;
    others.forEach((t, i) => {
      territories[t.id].troops = Math.floor(rest / others.length) + (i < rest % others.length ? 1 : 0);
    });
  }

  // Neutrale Truppen: pro Symmetrie-Klasse gleich → fair für alle
  for (const t of map.territories) {
    if (t.homeOf) continue;
    const rng = mulberry32(config.mapSeed * 31 + t.cls * 101);
    territories[t.id].troops = rng() < config.neutralWeakChance ? 1 + Math.floor(rng() * config.neutralWeakMax) : 0;
  }

  return {
    version: 2,
    seed,
    round: 1,
    phase: 'setup',
    players: CIVILIZATIONS.map((c) => ({ id: c.id, alive: true, fortsToPlace: config.fortsPerPlayer })),
    map,
    territories,
    winner: null,
    eliminated: [],
    routes: [],   // laufende Mehr-Felder-Routen: [{ playerId, at, troops, path: [at, …, Ziel] }]
  };
}

/** Gesamte Truppen eines Spielers. */
export function totalTroops(state, playerId) {
  return state.territories.reduce((sum, t) => sum + (t.owner === playerId ? t.troops : 0), 0);
}

/** Gebiete eines Spielers (ids). */
export function territoriesOf(state, playerId) {
  return state.territories.filter((t) => t.owner === playerId).map((t) => t.id);
}

export function getPlayer(state, playerId) {
  return state.players.find((p) => p.id === playerId);
}

/**
 * Verteidigungsstärke eines Gebiets.
 *   walls     = feste Grundstärke (Hauptstadt des Besitzers: capitalWallStrength = 20 Soldaten,
 *               Fort: fortBaseStrength) – statisch, fällt im Kampf zuerst, erholt sich danach.
 *               Eine eroberte Hauptstadt hat keine Mauer mehr (ihr Gründer ist ausgeschieden).
 *   troops    = bewegliche Truppen (echte Anzahl)
 *   resting   = davon ruhend (Zzz)
 *   effective = kämpfende Stärke: wache Truppen + ruhende × restingDefenseMultiplier (gerundet)
 *   total     = walls + effective
 * @returns {{ walls, troops, resting, effective, total }}
 */
export function defenseOf(state, territoryId, config) {
  const t = state.territories[territoryId];
  const info = state.map.territories[territoryId];
  let walls = 0;
  if (info.capitalOf && info.capitalOf === t.owner) walls = config.capitalWallStrength;
  else if (t.fort) walls = config.fortBaseStrength;
  const resting = Math.min(t.resting, t.troops);
  const mult = config.restingDefenseMultiplier ?? 1;
  const effective = t.troops - resting + Math.round(resting * mult);
  return { walls, troops: t.troops, resting, effective, total: walls + effective };
}

// ---- Fort-Platzierung (phase 'setup') -------------------------------------

/** Darf playerId auf territoryId ein Fort bauen? → { ok, reason } */
export function canPlaceFort(state, playerId, territoryId) {
  const player = getPlayer(state, playerId);
  const t = state.territories[territoryId];
  const info = state.map.territories[territoryId];
  if (state.phase !== 'setup') return { ok: false, reason: 'Forts werden nur zu Spielbeginn gebaut.' };
  if (!player || player.fortsToPlace <= 0) return { ok: false, reason: 'Keine Forts mehr übrig.' };
  if (!t || t.owner !== playerId) return { ok: false, reason: 'Nur auf eigenen Gebieten.' };
  if (info.capitalOf) return { ok: false, reason: 'Nicht auf der Hauptstadt.' };
  if (t.fort) return { ok: false, reason: 'Hier steht schon ein Fort.' };
  return { ok: true };
}

/**
 * Fort bauen: Das Gebiet erhält die feste Grundstärke fortBaseStrength (15).
 * Diese Grundstärke ist statisch (zieht nie) und erholt sich nach jedem Kampf.
 * Alle Truppen auf dem Fort-Gebiet (troops) bleiben normal beweglich.
 * Haben alle Spieler ihre Forts gesetzt, beginnt die Planungsphase.
 */
export function placeFort(state, playerId, territoryId, config) {
  const check = canPlaceFort(state, playerId, territoryId);
  if (!check.ok) throw new Error(check.reason);
  const next = cloneState(state);
  const t = next.territories[territoryId];
  t.fort = true;
  getPlayer(next, playerId).fortsToPlace -= 1;
  if (next.players.every((p) => !p.alive || p.fortsToPlace === 0)) next.phase = 'planning';
  return next;
}

/**
 * Automatische Fort-Wahl (für KI und Vorschau): die Base-Gebiete mit den
 * meisten Nachbarn außerhalb der eigenen Base (= Front). Deterministisch.
 */
export function autoFortChoice(state, playerId) {
  const own = new Set(territoriesOf(state, playerId));
  return state.map.territories
    .filter((t) => own.has(t.id) && !t.capitalOf && !state.territories[t.id].fort)
    .map((t) => ({ id: t.id, cls: t.cls, front: t.neighbors.filter((n) => !own.has(n)).length }))
    .sort((a, b) => b.front - a.front || a.cls - b.cls)
    .slice(0, getPlayer(state, playerId).fortsToPlace)
    .map((x) => x.id);
}

/** Alle (oder bestimmte) Spieler setzen ihre Forts automatisch. */
export function autoPlaceAllForts(state, config, playerIds = state.players.map((p) => p.id)) {
  let next = state;
  for (const pid of playerIds) {
    for (const id of autoFortChoice(next, pid)) next = placeFort(next, pid, id, config);
  }
  return next;
}
