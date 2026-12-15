/*
 * Test-Werkzeuge für das 🧪 Vorschau-Panel und tests.html.
 * KEINE Spielregeln und keine KI – nur Hilfen, um Zustände zu erzeugen.
 */
import { cloneState } from './state.js';
import { validateOrder, availableTroops } from './orders.js';
import { mulberry32 } from './rng.js';

/** Ruhe-Zustand für Gebiete setzen (alle Truppen ruhen bzw. keine). */
export function setResting(state, ids, on) {
  const next = cloneState(state);
  for (const id of ids) next.territories[id].resting = on ? next.territories[id].troops : 0;
  return next;
}

/** Truppen auf einem Gebiet ändern (nie unter 0, max. 999). */
export function adjustTroops(state, id, delta) {
  const next = cloneState(state);
  const t = next.territories[id];
  t.troops = Math.max(0, Math.min(999, t.troops + delta));
  t.resting = Math.min(t.resting, t.troops);
  return next;
}

/**
 * Zufällige, aber gültige Befehle für Testrunden (keine KI!).
 * Jeder lebende Spieler schickt von einigen Gebieten einen Teil der Truppen
 * zu einem zufälligen Nachbarn. Zeitpunkte zufällig in der Planungsphase.
 */
export function randomOrders(state, seed, config) {
  const rng = mulberry32(seed);
  let orders = [];
  for (const p of state.players.filter((pl) => pl.alive)) {
    const own = state.territories.filter((t) => t.owner === p.id && !t.fort);
    for (const t of own) {
      if (rng() < 0.4) continue;
      const avail = availableTroops(state, orders, p.id, t.id);
      if (avail < 1) continue;
      const nbs = state.map.territories[t.id].neighbors;
      const to = nbs[Math.floor(rng() * nbs.length)];
      const troops = 1 + Math.floor(rng() * avail);
      const draft = { playerId: p.id, from: t.id, to, troops };
      if (!validateOrder(state, orders, draft, config).ok) continue;
      orders = [...orders, {
        ...draft,
        orderSeq: orders.length + 1,
        placedAtMs: Math.floor(rng() * config.roundDurationSec * 1000),
      }];
    }
  }
  return orders;
}
