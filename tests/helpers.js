/*
 * Hilfen zum Bauen von Test-Situationen.
 */
import { CONFIG } from '../src/game/config.js';
import { createInitialState, cloneState } from '../src/game/state.js';

export { CONFIG };

/** Startzustand direkt in der Planungsphase, ohne Forts. */
export function planningState() {
  const s = cloneState(createInitialState(CONFIG, 1));
  s.phase = 'planning';
  for (const p of s.players) p.fortsToPlace = 0;
  return s;
}

/** Gebiet im Zustand setzen (verändert s direkt – nur für Testaufbau). */
export function setT(s, id, owner, troops, extra = {}) {
  Object.assign(s.territories[id], { owner, troops, resting: 0, fort: false }, extra);
  return s;
}

export function capitalOf(s, civ) {
  return s.map.territories.find((t) => t.capitalOf === civ).id;
}

export function neighborsOf(s, id) {
  return s.map.territories[id].neighbors;
}

/** Ein Paar benachbarter Gebiete, die beide NICHT Hauptstadt sind. */
export function plainNeighborPair(s) {
  for (const t of s.map.territories) {
    if (t.capitalOf) continue;
    for (const n of t.neighbors) if (!s.map.territories[n].capitalOf) return [t.id, n];
  }
  throw new Error('kein Paar gefunden');
}

/** Ein Gebiet ohne Hauptstadt mit mindestens 2 Nachbarn ohne Hauptstadt → [mitte, a, b]. */
export function plainTriple(s) {
  for (const t of s.map.territories) {
    if (t.capitalOf) continue;
    const nbs = t.neighbors.filter((n) => !s.map.territories[n].capitalOf);
    if (nbs.length >= 2) return [t.id, nbs[0], nbs[1]];
  }
  throw new Error('kein Tripel gefunden');
}

/** Ein Befehl mit festem Zeitpunkt. */
export function order(playerId, from, to, troops, placedAtMs, orderSeq = 1) {
  return { orderSeq, playerId, from, to, troops, placedAtMs };
}
