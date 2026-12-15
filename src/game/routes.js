/*
 * Routen: Ziele über mehrere Felder (reine Logik).
 *
 * Ein Befehl darf eine Route tragen: order.route = [nächstes Feld, …, Ziel].
 * Pro Runde marschieren die Truppen genau 1 Feld (zu order.to = route[0]).
 * Kommen sie friedlich an (eigenes Feld oder leeres Feld ohne Kampf), merkt sich der
 * Zustand den Rest als state.routes-Eintrag { playerId, at, troops, path }.
 * Zu Beginn der nächsten Planung wird daraus wieder ein Befehl (routeOrders).
 * Kampf-Stopp: Gibt es unterwegs einen Kampf, endet die Route dort immer.
 */
import { addOrder } from './orders.js';

/**
 * Günstigster Weg von → nach (Dijkstra über die Nachbarschaft).
 * Kosten je betretenem Feld: eigenes routeCostOwn, sonst routeCostForeign.
 * @returns {number[]|null} [from, …, to] oder null
 */
export function findRoute(state, playerId, from, to, config) {
  if (from === to) return null;
  const n = state.territories.length;
  const cost = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(-1);
  const done = new Array(n).fill(false);
  cost[from] = 0;
  for (;;) {
    let cur = -1;
    for (let i = 0; i < n; i++) if (!done[i] && cost[i] < Infinity && (cur < 0 || cost[i] < cost[cur])) cur = i;
    if (cur < 0 || cur === to) break;
    done[cur] = true;
    for (const nb of state.map.territories[cur].neighbors) {
      const step = state.territories[nb].owner === playerId ? config.routeCostOwn : config.routeCostForeign;
      if (cost[cur] + step < cost[nb]) { cost[nb] = cost[cur] + step; prev[nb] = cur; }
    }
  }
  if (cost[to] === Infinity) return null;
  const path = [to];
  while (path[0] !== from) path.unshift(prev[path[0]]);
  return path;
}

/** Ist route ein gültiger Weg, der bei `to` beginnt (lauter direkte Nachbarn)? */
export function isValidRoute(state, to, route) {
  if (!Array.isArray(route) || route.length < 1 || route[0] !== to) return false;
  for (let i = 1; i < route.length; i++) {
    if (!state.map.territories[route[i - 1]]?.neighbors.includes(route[i])) return false;
  }
  return true;
}

/**
 * Befehls-Entwurf für ein (evtl. entferntes) Ziel: 1. Schritt + Rest-Route.
 * @returns {{ from, to, route?, path } | null}
 */
export function routeDraft(state, playerId, from, target, config) {
  const path = findRoute(state, playerId, from, target, config);
  if (!path) return null;
  const draft = { from, to: path[1], path };
  if (path.length > 2) draft.route = path.slice(1);
  return draft;
}

/**
 * Laufende Routen eines Spielers als Befehle für diese Runde (Zeitpunkt 0 = ganz vorne).
 * Routen, deren Truppen fehlen oder deren Feld nicht mehr dem Spieler gehört, entfallen.
 * @returns {Array} neue Befehlsliste
 */
export function routeOrders(state, playerId, orders, config) {
  let list = orders;
  for (const r of state.routes ?? []) {
    if (r.playerId !== playerId || r.path.length < 2) continue;
    if (state.territories[r.at].owner !== playerId) continue;
    const res = addOrder(state, list, {
      playerId, from: r.at, to: r.path[1], troops: r.troops,
      route: r.path.length > 2 ? r.path.slice(1) : undefined, placedAtMs: 0,
    }, config, { clampTroops: true });
    if (res.ok) list = res.orders;
  }
  return list;
}
