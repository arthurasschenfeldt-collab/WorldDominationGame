/*
 * Tests: Mehr-Felder-Routen (1 Feld je Runde, Kampf-Stopp) – src/game/routes.js.
 */
import { group, test, assert, assertEqual } from './harness.js';
import { CONFIG, planningState, setT } from './helpers.js';
import { addOrder } from '../src/game/orders.js';
import { resolveRound } from '../src/game/rules.js';
import { startPlanning, resetPlayerOrders } from '../src/game/round.js';
import { findRoute, routeDraft, routeOrders } from '../src/game/routes.js';

/** Eine Kette a–b–c–d aus 4 Gebieten (je direkte Nachbarn, a und c keine Nachbarn), ohne Hauptstädte. */
function chain(s) {
  const T = s.map.territories;
  for (const a of T) {
    if (a.capitalOf) continue;
    for (const b of a.neighbors) {
      if (T[b].capitalOf) continue;
      for (const c of T[b].neighbors) {
        if (c === a.id || T[c].capitalOf || a.neighbors.includes(c)) continue;
        for (const d of T[c].neighbors) {
          if ([a.id, b].includes(d) || T[d].capitalOf || T[b].neighbors.includes(d) || a.neighbors.includes(d)) continue;
          return [a.id, b, c, d];
        }
      }
    }
  }
  throw new Error('keine Kette gefunden');
}

/** Alle Gebiete neutral mit 0, damit nur die Kette zählt. */
function emptyWorld() {
  const s = planningState();
  for (const t of s.territories) setT(s, t.id, null, 0);
  return s;
}

group('Routen (Mehr-Felder-Ziele)');

test('Routensuche: Weg aus direkten Nachbarn, bevorzugt eigene Gebiete', () => {
  const s = emptyWorld();
  const [a, b, c, d] = chain(s);
  for (const id of [a, b, c, d]) setT(s, id, 'rome', 1);
  const path = findRoute(s, 'rome', a, d, CONFIG);
  assertEqual(path[0], a);
  assertEqual(path[path.length - 1], d);
  for (let i = 1; i < path.length; i++) assert(s.map.territories[path[i - 1]].neighbors.includes(path[i]));
  assert(path.length <= 4);
});

test('Entferntes Ziel → 1. Schritt als Befehl, Rest als Route', () => {
  const s = emptyWorld();
  const [a, b, c, d] = chain(s);
  for (const id of [a, b, c, d]) setT(s, id, 'rome', 1);
  setT(s, a, 'rome', 6);
  const draft = routeDraft(s, 'rome', a, d, CONFIG);
  assertEqual(draft.to, draft.path[1]);
  assert(draft.route && draft.route[0] === draft.to && draft.route[draft.route.length - 1] === d);
  const res = addOrder(s, [], { playerId: 'rome', troops: 6, ...draft }, CONFIG);
  assert(res.ok, res.reason);
  assertEqual(res.order.route, draft.route);
});

test('Ungültige Route wird abgelehnt', () => {
  const s = emptyWorld();
  const [a, b, , d] = chain(s);
  setT(s, a, 'rome', 5);
  const res = addOrder(s, [], { playerId: 'rome', from: a, to: b, troops: 2, route: [b, d] }, CONFIG);
  assert(!res.ok);
});

test('Pro Runde nur 1 Feld: Route läuft über mehrere Runden bis zum Ziel', () => {
  let s = emptyWorld();
  const [a, b, c, d] = chain(s);
  for (const id of [b, c, d]) setT(s, id, 'rome', 0);
  setT(s, a, 'rome', 6);
  const route = [b, c, d];
  const o = addOrder(s, [], { playerId: 'rome', from: a, to: b, troops: 6, route }, CONFIG).orders;
  // Runde 1: nur bis b
  s = resolveRound(s, o, 1, CONFIG).state;
  assertEqual(s.territories[b].troops - s.map.territories[b].production, 6, 'nur 1 Feld weit');
  assertEqual(s.territories[c].troops, s.map.territories[c].production, 'c noch nicht erreicht');
  assertEqual(s.routes, [{ playerId: 'rome', at: b, troops: 6, path: [b, c, d] }]);
  // Runde 2: automatisch weiter nach c
  const o2 = routeOrders(s, 'rome', [], CONFIG);
  assertEqual(o2.map((x) => [x.from, x.to, x.troops]), [[b, c, 6]]);
  s = resolveRound(s, o2, 2, CONFIG).state;
  assertEqual(s.routes[0].at, c);
  // Runde 3: Ziel erreicht → keine Route mehr
  s = resolveRound(s, routeOrders(s, 'rome', [], CONFIG), 3, CONFIG).state;
  assertEqual(s.routes, []);
  assert(s.territories[d].troops >= 6, 'am Ziel angekommen');
});

test('Leeres neutrales Feld unterwegs: kampflos besetzt, Route läuft weiter', () => {
  let s = emptyWorld();
  const [a, b, c] = chain(s);
  setT(s, a, 'rome', 5);
  const o = addOrder(s, [], { playerId: 'rome', from: a, to: b, troops: 5, route: [b, c] }, CONFIG).orders;
  const r = resolveRound(s, o, 1, CONFIG);
  assertEqual(r.state.territories[b].owner, 'rome');
  assertEqual(r.state.routes.length, 1);
});

test('Kampf-Stopp: nach einem Kampf endet die Route immer (auch nach Sieg)', () => {
  const s = emptyWorld();
  const [a, b, c] = chain(s);
  setT(s, a, 'rome', 40);
  setT(s, b, 'egypt', 1);
  const o = addOrder(s, [], { playerId: 'rome', from: a, to: b, troops: 40, route: [b, c] }, CONFIG).orders;
  const { state, events } = resolveRound(s, o, 1, CONFIG);
  const battle = events.find((e) => e.type === 'battle');
  assert(battle.routeStopped, 'Kampf markiert den Stopp');
  assertEqual(state.territories[b].owner, 'rome', 'Sieg');
  assertEqual(state.routes, [], 'keine Weiterreise');
  assertEqual(state.territories[c].owner, null);
});

test('Zurücksetzen bricht laufende Routen ab', () => {
  let s = emptyWorld();
  const [a, b, c, d] = chain(s);
  for (const id of [b, c, d]) setT(s, id, 'rome', 0);
  setT(s, a, 'rome', 6);
  s = resolveRound(s, addOrder(s, [], { playerId: 'rome', from: a, to: b, troops: 6, route: [b, c, d] }, CONFIG).orders, 1, CONFIG).state;
  let plan = startPlanning(s, 0);
  plan = { ...plan, orders: routeOrders(s, 'rome', plan.orders, CONFIG) };
  assertEqual(plan.orders.length, 1);
  plan = resetPlayerOrders(plan, 'rome');
  s = resolveRound(s, plan.orders, 2, CONFIG).state;
  assertEqual(s.routes, [], 'Route abgebrochen');
});
