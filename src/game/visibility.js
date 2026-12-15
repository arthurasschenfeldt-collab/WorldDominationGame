/*
 * Sichtbarkeit der Truppenzahlen („Nebel“).
 *
 *   - Besitzer aller Gebiete sind immer sichtbar.
 *   - Truppenzahlen sieht man auf eigenen Gebieten und auf allen Gebieten,
 *     die direkt an ein eigenes Gebiet angrenzen.
 *   - Überall sonst: „?“.
 *   - viewerId = null (Zuschauer) oder ein ausgeschiedener Spieler → alles sichtbar.
 */
import { getPlayer } from './state.js';

/** Menge der Gebiets-ids, deren Truppenzahl viewerId sehen darf. */
export function visibleTroopIds(state, viewerId) {
  const all = new Set(state.territories.map((t) => t.id));
  if (!viewerId) return all;
  const player = getPlayer(state, viewerId);
  if (!player || !player.alive) return all;

  const visible = new Set();
  for (const t of state.territories) {
    if (t.owner !== viewerId) continue;
    visible.add(t.id);
    for (const n of state.map.territories[t.id].neighbors) visible.add(n);
  }
  return visible;
}

/**
 * Sicht eines Spielers auf den Zustand: fremde, nicht sichtbare Truppenzahlen
 * werden durch null ersetzt (troopsVisible = false). Für Anzeige und später Multiplayer.
 */
export function viewFor(state, viewerId) {
  const visible = visibleTroopIds(state, viewerId);
  return state.territories.map((t) => (visible.has(t.id)
    ? { ...t, troopsVisible: true }
    : { ...t, troops: null, resting: null, troopsVisible: false }));
}
