/*
 * Tests: KI (src/game/ai.js) und Ereignis-Wiedergabe (src/game/replay.js).
 */
import { group, test, assert, assertEqual } from './harness.js';
import { CONFIG, planningState, setT, plainNeighborPair } from './helpers.js';
import { mulberry32 } from '../src/game/rng.js';
import { createInitialState, autoPlaceAllForts } from '../src/game/state.js';
import { validateOrder } from '../src/game/orders.js';
import { resolveRound } from '../src/game/rules.js';
import { planAiOrders, planAllAiOrders, aiPersonalities } from '../src/game/ai.js';
import { applyEvent, battleResultText } from '../src/game/replay.js';

const startGame = (seed = 1) => autoPlaceAllForts(createInitialState(CONFIG, seed), CONFIG);

// ---------------------------------------------------------------------------
group('KI');

test('Persönlichkeiten: Ägypten aggressiv, Griechenland vorsichtig, Babylon Opportunist', () => {
  assertEqual(aiPersonalities('rome', CONFIG), { egypt: 'aggressive', greece: 'cautious', babylon: 'opportunist' });
});

test('KI-Befehle sind gültig (gleiche Prüfung wie beim Menschen) und nur für KIs', () => {
  const s = startGame();
  const orders = planAllAiOrders(s, 'rome', 42, CONFIG);
  assert(orders.length > 0, 'die KIs planen etwas');
  assert(orders.every((o) => o.playerId !== 'rome'), 'keine Befehle für den Menschen');
  let checked = [];
  for (const o of orders) {
    const res = validateOrder(s, checked, o, CONFIG);
    assert(res.ok, `ungültig: ${o.playerId} ${o.from}→${o.to} (${res.reason})`);
    checked = [...checked, o];
  }
});

test('KI ist deterministisch (gleicher Seed → gleiche Befehle)', () => {
  const s = startGame();
  assertEqual(planAllAiOrders(s, 'rome', 7, CONFIG), planAllAiOrders(s, 'rome', 7, CONFIG));
});

test('Klickzeiten: Aggressiv früh, Vorsichtig spät', () => {
  const s = startGame();
  const orders = planAllAiOrders(s, 'rome', 9, CONFIG);
  const times = (pid) => orders.filter((o) => o.playerId === pid).map((o) => o.placedAtMs);
  const total = CONFIG.roundDurationSec * 1000;
  assert(times('egypt').every((t) => t < 0.45 * total), 'aggressiv ' + times('egypt'));
  assert(times('greece').every((t) => t > 0.45 * total), 'vorsichtig ' + times('greece'));
});

test('Fort-Truppen greifen an (die 15 Grundstärke ist nicht in troops)', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  for (const t of s.territories) setT(s, t.id, t.owner === 'egypt' ? 'egypt' : null, 0);
  setT(s, a, 'egypt', 10, { fort: true });
  setT(s, b, null, 0);
  const orders = planAiOrders(s, 'egypt', 'aggressive', 'normal', [], CONFIG, mulberry32(1));
  assert(orders.some((o) => o.from === a && s.territories[o.to].owner !== 'egypt'), 'Angriff vom Fort aus');
});

test('Vorsichtig greift bei 1:1 nicht an, Aggressiv schon', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  for (const t of s.territories) setT(s, t.id, null, 50); // alles stark neutral, nichts lohnt
  setT(s, a, 'egypt', 6);
  setT(s, b, 'rome', 5);
  const cautious = planAiOrders(s, 'egypt', 'cautious', 'normal', [], CONFIG, mulberry32(2));
  const aggressive = planAiOrders(s, 'egypt', 'aggressive', 'normal', [], CONFIG, mulberry32(2));
  assert(!cautious.some((o) => o.to === b), 'vorsichtig wartet');
  assert(aggressive.some((o) => o.to === b), 'aggressiv greift an');
});

test('Opportunist schnappt leere neutrale Felder', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  for (const t of s.territories) setT(s, t.id, null, 50);
  setT(s, a, 'babylon', 4);
  setT(s, b, null, 0);
  const orders = planAiOrders(s, 'babylon', 'opportunist', 'normal', [], CONFIG, mulberry32(3));
  assert(orders.some((o) => o.from === a && o.to === b));
});

test('Hinterland-Truppen ziehen Richtung Front', () => {
  const s = startGame();
  const own = s.territories.filter((t) => t.owner === 'greece').map((t) => t.id);
  const inner = own.find((id) => s.map.territories[id].neighbors.every((n) => s.territories[n].owner === 'greece'));
  if (inner === undefined) return; // Karte ohne Binnengebiet: nichts zu prüfen
  setT(s, inner, 'greece', 12);
  s.phase = 'planning';
  const orders = planAiOrders(s, 'greece', 'cautious', 'normal', [], CONFIG, mulberry32(4));
  assert(orders.some((o) => o.from === inner), 'Binnengebiet gibt Truppen ab');
});

test('Partie nur mit KIs endet mit einem Sieger', () => {
  let s = startGame(3);
  let r = 0;
  while (s.phase !== 'over' && r < 150) {
    const seed = 1000 + r;
    s = resolveRound(s, planAllAiOrders(s, null, seed, CONFIG), seed + 1, CONFIG).state;
    r++;
  }
  assertEqual(s.phase, 'over', 'nach ' + r + ' Runden');
  assert(s.winner);
});

// ---------------------------------------------------------------------------
group('Ausführphase (Wiedergabe)');

test('Ereignisse Schritt für Schritt ergeben den Endzustand (ohne Produktion)', () => {
  let s = startGame(5);
  for (let r = 0; r < 8; r++) {
    const seed = 500 + r;
    const orders = planAllAiOrders(s, null, seed, CONFIG);
    const { state: end, events } = resolveRound(s, orders, seed + 1, CONFIG);
    let shown = s;
    for (const e of events) shown = applyEvent(shown, e);
    for (const t of end.territories) {
      assertEqual(shown.territories[t.id].owner, t.owner, `Besitzer Gebiet ${t.id} Runde ${r}`);
      const prod = t.owner && end.phase !== 'over' ? end.map.territories[t.id].production : 0;
      assertEqual(shown.territories[t.id].troops + prod, t.troops, `Truppen Gebiet ${t.id} Runde ${r}`);
    }
    s = end;
    if (s.phase === 'over') break;
  }
});

test('Kampf-Ergebnistext „−Angreifer / −Verteidiger“', () => {
  assertEqual(battleResultText({ attackerLosses: 4, defenderLosses: 1, wallLosses: 1 }), '−4 / −2');
});
