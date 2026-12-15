/*
 * Tests: Befehle, Ruhe-Regel, Kampf, Rundenauflösung, Ausscheiden, Sieg, Planungsphase.
 */
import { group, test, assert, assertEqual } from './harness.js';
import {
  CONFIG, planningState, setT, capitalOf, plainNeighborPair, plainTriple, order,
} from './helpers.js';
import { mulberry32 } from '../src/game/rng.js';
import { addOrder, validateOrder, sequenceOrders, availableTroops } from '../src/game/orders.js';
import { fight, defenderLossChance } from '../src/game/combat.js';
import { resolveRound } from '../src/game/rules.js';
import { defenseOf } from '../src/game/state.js';
import {
  startPlanning, planOrder, timeLeftMs, markReady, isPlanningOver, resetPlayerOrders,
} from '../src/game/round.js';

// ---------------------------------------------------------------------------
group('Befehle & Ruhe-Regel');

test('Nur direkt benachbarte Gebiete sind erlaubt', () => {
  const s = planningState();
  const [a] = plainNeighborPair(s);
  setT(s, a, 'rome', 5);
  const far = s.territories.find((t) => t.id !== a && !s.map.territories[a].neighbors.includes(t.id));
  assert(!validateOrder(s, [], { playerId: 'rome', from: a, to: far.id, troops: 1 }, CONFIG).ok);
});

test('Alle Truppen verschieben ist erlaubt (Startfeld bleibt mit 0 zurück)', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 5);
  setT(s, b, 'rome', 0);
  const res = addOrder(s, [], { playerId: 'rome', from: a, to: b, troops: 5 }, CONFIG);
  assert(res.ok, res.reason);
  assertEqual(res.kind, 'move');
  const after = resolveRound(s, res.orders, 1, CONFIG).state;
  assertEqual(after.territories[a].troops, 0 + s.map.territories[a].production);
  assertEqual(after.territories[b].troops, 5 + s.map.territories[b].production);
});

test('Angriff braucht mindestens 1 Truppe', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 5);
  setT(s, b, null, 3);
  assert(!validateOrder(s, [], { playerId: 'rome', from: a, to: b, troops: 0 }, CONFIG).ok);
  assertEqual(validateOrder(s, [], { playerId: 'rome', from: a, to: b, troops: 1 }, CONFIG).kind, 'attack');
});

test('Mehr Truppen als verfügbar werden abgelehnt (verplante zählen mit)', () => {
  const s = planningState();
  const [m, a, b] = plainTriple(s);
  setT(s, m, 'rome', 5);
  setT(s, a, 'rome', 0);
  setT(s, b, 'rome', 0);
  const r1 = addOrder(s, [], { playerId: 'rome', from: m, to: a, troops: 3 }, CONFIG);
  assertEqual(availableTroops(s, r1.orders, 'rome', m), 2);
  assert(!addOrder(s, r1.orders, { playerId: 'rome', from: m, to: b, troops: 3 }, CONFIG).ok, '3 statt 2 erlaubt');
  assert(addOrder(s, r1.orders, { playerId: 'rome', from: m, to: b, troops: 2 }, CONFIG).ok);
});

test('Ruhe-Regel (Planung): ankommende Truppen dürfen nicht weiterziehen, vorherige schon', () => {
  const s = planningState();
  const [m, a, b] = plainTriple(s); // a → m → b
  setT(s, a, 'rome', 5);
  setT(s, m, 'rome', 2);
  setT(s, b, 'rome', 0);
  const r1 = addOrder(s, [], { playerId: 'rome', from: a, to: m, troops: 5 }, CONFIG);
  assert(!addOrder(s, r1.orders, { playerId: 'rome', from: m, to: b, troops: 3 }, CONFIG).ok, 'Ankömmlinge zogen weiter');
  assert(addOrder(s, r1.orders, { playerId: 'rome', from: m, to: b, troops: 2 }, CONFIG).ok, 'Alte Truppen blockiert');
});

test('Ruhe-Regel (Ausführung): ruhende Truppen ziehen nicht weiter, verteidigen aber', () => {
  const s = planningState();
  const [m, a, b] = plainTriple(s);
  setT(s, a, 'rome', 5);
  setT(s, m, 'rome', 2);
  setT(s, b, 'rome', 0);
  // Ungeprüfte Liste (z. B. fehlerhafte KI): m → b will 6 schicken
  const orders = [order('rome', a, m, 5, 100, 1), order('rome', m, b, 6, 200, 2)];
  const { events } = resolveRound(s, orders, 1, CONFIG);
  const second = events.find((e) => e.type === 'move' && e.from === m);
  assertEqual(second.troops, 2, 'nur die 2 alten Truppen');
});

test('Befehle werden nach Zeitpunkt sortiert und neu nummeriert (orderSeq)', () => {
  const list = [order('egypt', 1, 2, 1, 5000, 1), order('rome', 3, 4, 1, 1000, 1), order('rome', 5, 6, 1, 3000, 2)];
  const seq = sequenceOrders(list);
  assertEqual(seq.map((o) => o.placedAtMs), [1000, 3000, 5000]);
  assertEqual(seq.map((o) => o.orderSeq), [1, 2, 3]);
});

// ---------------------------------------------------------------------------
group('Kampf');

test('Verlustchance folgt A^k / (A^k + V^k)', () => {
  assertEqual(defenderLossChance(10, 10, 1.3), 0.5);
  const p = defenderLossChance(2, 1, 1.3);
  assert(Math.abs(p - 2 ** 1.3 / (2 ** 1.3 + 1)) < 1e-12);
  assertEqual(defenderLossChance(5, 0, 1.3), 1);
});

test('Kampf endet, wenn eine Seite 0 hat; Verluste = Mini-Runden', () => {
  const r = fight(12, 9, 0, 1.3, mulberry32(3));
  assert(r.attackersLeft === 0 || r.defendersLeft === 0);
  assertEqual(r.attackerLosses + r.defenderLosses, r.rounds);
});

test('Gleicher Seed → gleicher Kampfausgang', () => {
  assertEqual(fight(20, 15, 5, 1.3, mulberry32(99)), fight(20, 15, 5, 1.3, mulberry32(99)));
});

test('Statistik: 1 gegen 1 gewinnt der Angreifer etwa jedes zweite Mal', () => {
  const rng = mulberry32(2024);
  let wins = 0;
  for (let i = 0; i < 4000; i++) if (fight(1, 1, 0, 1.3, rng).attackerWon) wins++;
  assert(Math.abs(wins / 4000 - 0.5) < 0.03, 'Quote ' + wins / 4000);
});

test('Übermacht gewinnt fast immer (30 gegen 3)', () => {
  const rng = mulberry32(5);
  let wins = 0;
  for (let i = 0; i < 500; i++) if (fight(30, 3, 0, 1.3, rng).attackerWon) wins++;
  assert(wins > 490, 'nur ' + wins);
});

test('Mauer-Verteidiger fallen zuerst', () => {
  const r = fight(200, 3, 5, 1.3, mulberry32(1));
  assert(r.attackerWon);
  assertEqual(r.wallLosses, 5);
  assertEqual(r.defenderLosses, 3);
});

test('Begrenzte Zufalls-Odds: Verlustchance bleibt zwischen combatChanceMin und combatChanceMax', () => {
  assert(CONFIG.combatChanceMin > 0 && CONFIG.combatChanceMax < 1, 'Grenzen in config.js');
  const lim = { chanceMin: CONFIG.combatChanceMin, chanceMax: CONFIG.combatChanceMax };
  // 30 gegen 1: ungebremst ≈ 0.99, begrenzt höchstens 0.95 → ein Zufallswert von 0.97 trifft den Angreifer
  const strong = fight(30, 1, 0, 1.3, () => 0.97, lim);
  assert(strong.attackerLosses > 0, 'auch Übermacht kann Verluste haben');
  const unbounded = fight(30, 1, 0, 1.3, () => 0.97);
  assertEqual(unbounded.attackerLosses, 0, 'ohne Grenze kein Verlust');
  // 1 gegen 30: begrenzt mindestens 0.05 → ein Zufallswert von 0.03 trifft den Verteidiger
  const weak = fight(1, 30, 0, 1.3, () => 0.03, lim);
  assert(weak.defenderLosses > 0, 'auch der Unterlegene hat eine Chance');
});

test('Übermacht-Niederlage: höchstens 2 × Verlust, der Rest zieht sich zurück', () => {
  const r = fight(20, 5, 0, 1.3, () => 0.999, { chanceMax: 0.95, maxAttackerLosses: 10 });
  assert(r.retreated && !r.attackerWon);
  assertEqual(r.attackerLosses, 10);
  assertEqual(r.attackersLeft, 10);
});

// ---------------------------------------------------------------------------
group('Rundenauflösung');

test('Zzz-Malus: ruhende Verteidiger kämpfen mit 85 %', () => {
  assertEqual(CONFIG.restingDefenseMultiplier, 0.85);
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, b, 'rome', 20, { resting: 20 });
  const d = defenseOf(s, b, CONFIG);
  assertEqual([d.troops, d.resting, d.effective, d.total], [20, 20, 17, 17]);
  setT(s, b, 'rome', 20, { resting: 4 });
  assertEqual(defenseOf(s, b, CONFIG).effective, 19, '16 wach + 4 × 0.85 ≈ 3');
  // Im Kampf: der Angreifer trifft auf die effektive Stärke, Verluste treffen echte Truppen
  setT(s, b, 'rome', 20, { resting: 20 });
  setT(s, a, 'egypt', 3);
  const { state, events } = resolveRound(s, [order('egypt', a, b, 3, 0)], 4, CONFIG);
  const battle = events.find((e) => e.type === 'battle');
  assertEqual(battle.effectiveDefenders, 17);
  assertEqual(battle.restingDefenders, 20);
  // nach der Runde: echte Truppen minus Verluste plus Produktion
  assertEqual(state.territories[b].troops, 20 - battle.defenderLosses + s.map.territories[b].production);
});

test('Übermacht-Rückzug im Spiel: Rückkehrer kommen heim und ruhen', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 25);
  setT(s, b, null, 5);
  const unlucky = { ...CONFIG, combatChanceMin: 0, combatChanceMax: 0 }; // Angreifer verliert jede Mini-Runde
  const { events } = resolveRound(s, [order('rome', a, b, 20, 0)], 1, unlucky);
  const battle = events.find((e) => e.type === 'battle');
  const retreat = events.find((e) => e.type === 'retreat');
  assert(battle.overwhelm && battle.retreated);
  assertEqual(battle.attackerLosses, 10, '2 × Verteidigungsstärke 5');
  assertEqual(retreat.troops, 10);
  // Ohne Übermacht (4 gegen 5) gibt es keinen Rückzug
  const s2 = planningState();
  setT(s2, a, 'rome', 4);
  setT(s2, b, null, 5);
  const r2 = resolveRound(s2, [order('rome', a, b, 4, 0)], 1, unlucky);
  assert(!r2.events.some((e) => e.type === 'retreat'));
  assertEqual(r2.events.find((e) => e.type === 'battle').attackerLosses, 4);
});

test('Rückzug: zurückgekehrte Truppen dürfen in derselben Runde nicht weiterziehen', () => {
  const s = planningState();
  const [a, m] = plainNeighborPair(s);
  setT(s, a, 'rome', 20);
  setT(s, m, null, 5);
  const unlucky = { ...CONFIG, combatChanceMin: 0, combatChanceMax: 0 };
  // a greift m mit allen 20 an (verliert, 10 kehren zurück); ein zweiter Befehl von a findet nur Ruhende
  const { events } = resolveRound(s, [order('rome', a, m, 20, 0, 1), order('rome', a, m, 10, 100, 2)], 1, unlucky);
  const v = events.find((e) => e.type === 'void' && e.orderSeq === 2);
  assert(v, 'zweiter Befehl verfällt: die Rückkehrer ruhen');
});

test('Leeres neutrales Gebiet wird ohne Kampf eingenommen', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 4);
  setT(s, b, null, 0);
  const { state, events } = resolveRound(s, [order('rome', a, b, 3, 0)], 1, CONFIG);
  assertEqual(state.territories[b].owner, 'rome');
  assert(events.some((e) => e.type === 'conquer' && e.fought === false));
  assert(!events.some((e) => e.type === 'battle'));
});

test('Gegenseitiger Angriff: wer zuerst bestätigt hat, greift zuerst an', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 10);
  setT(s, b, 'egypt', 10);
  const orders = [order('egypt', b, a, 10, 5000, 1), order('rome', a, b, 10, 1000, 1)];
  const { events } = resolveRound(s, orders, 7, CONFIG);
  const battles = events.filter((e) => e.type === 'battle' || e.type === 'conquer' || e.type === 'void');
  assertEqual(battles[0].playerId, 'rome', 'Rom (1 s) muss vor Ägypten (5 s) kämpfen');
});

test('Zwei Angriffe auf dasselbe leere Feld: der Schnellere besetzt und verteidigt', () => {
  const s = planningState();
  let target = null;
  let p1 = null;
  let p2 = null;
  for (const t of s.map.territories) {
    const nbs = t.neighbors.filter((n) => !s.map.territories[n].capitalOf);
    if (!t.capitalOf && nbs.length >= 2) { target = t.id; [p1, p2] = nbs; break; }
  }
  setT(s, target, null, 0);
  setT(s, p1, 'rome', 6);
  setT(s, p2, 'egypt', 6);
  const orders = [order('egypt', p2, target, 5, 2000, 1), order('rome', p1, target, 5, 1000, 1)];
  const { events } = resolveRound(s, orders, 11, CONFIG);
  const conquerFirst = events.find((e) => e.type === 'conquer');
  assertEqual(conquerFirst.playerId, 'rome');
  assertEqual(conquerFirst.fought, false);
  const battle = events.find((e) => e.type === 'battle');
  assertEqual(battle.playerId, 'egypt');
  assertEqual(battle.defender, 'rome', 'Rom verteidigt das gerade besetzte Feld');
});

test('Produktion je Gebiet, neutrale Gebiete produzieren nicht, Ruhe wird zurückgesetzt', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 5);
  setT(s, b, 'rome', 0);
  const neutral = s.territories.find((t) => t.owner === null);
  const before = neutral.troops;
  const { state } = resolveRound(s, [order('rome', a, b, 5, 0)], 1, CONFIG);
  assertEqual(state.territories[b].troops, 5 + s.map.territories[b].production);
  assertEqual(state.territories[neutral.id].troops, before);
  assert(state.territories.every((t) => t.resting === 0), 'Ruhe nicht zurückgesetzt');
  assertEqual(state.round, s.round + 1);
});

test('Hauptstadt mit 0 Truppen hat trotzdem Mauer-Verteidiger', () => {
  const s = planningState();
  const cap = capitalOf(s, 'rome');
  const nb = s.map.territories[cap].neighbors[0];
  setT(s, cap, 'rome', 0);
  setT(s, nb, 'egypt', 3);
  const { state, events } = resolveRound(s, [order('egypt', nb, cap, 3, 0)], 4, CONFIG);
  const battle = events.find((e) => e.type === 'battle');
  assert(battle, 'kein Kampf');
  assertEqual(battle.walls, CONFIG.capitalWallStrength);
  assertEqual(state.territories[cap].owner, 'rome', '3 Truppen dürfen 20 Mauer-Soldaten nicht überwinden');
});

test('Fort mit 0 Truppen muss trotzdem erobert werden (Grundstärke 10)', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 5);
  setT(s, b, 'egypt', 0, { fort: true });
  const { state, events } = resolveRound(s, [order('rome', a, b, 5, 0)], 2, CONFIG);
  const battle = events.find((e) => e.type === 'battle');
  assert(battle, 'kein Kampf');
  assertEqual(battle.walls, CONFIG.fortBaseStrength);
  assertEqual(state.territories[b].owner, 'egypt', '5 Truppen dürfen 10 Grundstärke nicht überwinden');
});

test('Fort-Grundstärke erholt sich nach dem Kampf und bleibt nach Eroberung bestehen', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 200);
  setT(s, b, 'egypt', 3, { fort: true });
  const { state, events } = resolveRound(s, [order('rome', a, b, 200, 0)], 6, CONFIG);
  const battle = events.find((e) => e.type === 'battle');
  assertEqual(battle.wallLosses, CONFIG.fortBaseStrength, 'Grundstärke fällt zuerst');
  assertEqual(state.territories[b].owner, 'rome');
  assertEqual(state.territories[b].fort, true, 'Fort bleibt stehen');
  // Rom verteidigt jetzt mit voller Grundstärke
  const again = { ...state, phase: 'planning' };
  setT(again, a, 'egypt', 4);
  const r2 = resolveRound(again, [order('egypt', a, b, 4, 0)], 9, CONFIG);
  assertEqual(r2.events.find((e) => e.type === 'battle').walls, CONFIG.fortBaseStrength);
});

test('Bewegliche Fort-Truppen greifen an, die Grundstärke bleibt zurück', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 8, { fort: true });
  setT(s, b, null, 0);
  const { state } = resolveRound(s, [order('rome', a, b, 8, 0)], 1, CONFIG);
  assertEqual(state.territories[b].owner, 'rome');
  assertEqual(state.territories[a].troops, s.map.territories[a].production, 'nur Produktion bleibt im Fort');
  assertEqual(state.territories[a].fort, true);
});

test('Hauptstadt-Mauer hat 20 Soldaten und fällt im Kampf zuerst', () => {
  assertEqual(CONFIG.capitalWallStrength, 20);
  const s = planningState();
  const cap = capitalOf(s, 'rome');
  const nb = s.map.territories[cap].neighbors[0];
  setT(s, cap, 'rome', 2);
  setT(s, nb, 'egypt', 300);
  const { state, events } = resolveRound(s, [order('egypt', nb, cap, 300, 0)], 12, CONFIG);
  const battle = events.find((e) => e.type === 'battle');
  assertEqual(battle.walls, 20);
  assertEqual(battle.wallLosses, 20, 'alle 20 Mauer-Soldaten fallen vor den Truppen');
  assertEqual(state.territories[cap].owner, 'egypt');
});

test('Hauptstadt-Mauer erholt sich nach einem abgewehrten Angriff', () => {
  const s = planningState();
  const cap = capitalOf(s, 'rome');
  const [a, b] = s.map.territories[cap].neighbors;
  setT(s, cap, 'rome', 0);
  setT(s, a, 'egypt', 6);
  setT(s, b, 'egypt', 6);
  const { events } = resolveRound(s, [order('egypt', a, cap, 6, 0, 1), order('egypt', b, cap, 6, 100, 2)], 3, CONFIG);
  const battles = events.filter((e) => e.type === 'battle');
  assertEqual(battles.length, 2);
  assertEqual(battles[1].walls, 20, 'zweiter Angriff trifft wieder auf volle 20');
});

test('Fällt die Hauptstadt: Ausscheiden, Übergabe an Hauptstadt/Forts, Rest neutral mit Truppen', () => {
  const s = planningState();
  const cap = capitalOf(s, 'rome');
  const attackFrom = s.map.territories[cap].neighbors[0];
  setT(s, cap, 'rome', 0);
  setT(s, attackFrom, 'egypt', 300);
  // Ein Fort weit weg von der Hauptstadt
  const romeLand = s.territories.filter((t) => t.owner === 'rome').map((t) => t.id);
  const fortId = romeLand.find((id) => id !== cap && !s.map.territories[cap].neighbors.includes(id));
  s.territories[fortId].fort = true;
  const near = new Set([cap, fortId, ...s.map.territories[cap].neighbors, ...s.map.territories[fortId].neighbors]);

  const { state, events } = resolveRound(s, [order('egypt', attackFrom, cap, 300, 0)], 3, CONFIG);
  assert(events.some((e) => e.type === 'eliminated' && e.player === 'rome' && e.by === 'egypt'), 'nicht ausgeschieden');
  assertEqual(state.players.find((p) => p.id === 'rome').alive, false);
  for (const id of romeLand) {
    if (id === attackFrom) continue;
    const t = state.territories[id];
    if (near.has(id)) assertEqual(t.owner, 'egypt', `Gebiet ${id} müsste an Ägypten gehen`);
    else {
      assertEqual(t.owner, null, `Gebiet ${id} müsste neutral werden`);
      assertEqual(t.troops, s.territories[id].troops, `Gebiet ${id} behält Truppen`);
    }
  }
  assert(state.territories.every((t) => t.owner !== 'rome'), 'Rom besitzt noch Land');
});

test('Befehle eines ausgeschiedenen Spielers verfallen', () => {
  const s = planningState();
  const cap = capitalOf(s, 'rome');
  const attackFrom = s.map.territories[cap].neighbors[0];
  setT(s, cap, 'rome', 0);
  setT(s, attackFrom, 'egypt', 300);
  const romeOther = s.territories.find((t) => t.owner === 'rome' && t.id !== cap && t.troops > 0);
  const to = s.map.territories[romeOther.id].neighbors[0];
  const orders = [order('egypt', attackFrom, cap, 300, 0, 1), order('rome', romeOther.id, to, 1, 9000, 1)];
  const { events } = resolveRound(s, orders, 3, CONFIG);
  assert(events.some((e) => e.type === 'void' && e.playerId === 'rome'), 'Rom-Befehl nicht verfallen');
});

test('Letzter Überlebender gewinnt', () => {
  const s = planningState();
  for (const p of s.players) if (p.id !== 'rome' && p.id !== 'egypt') p.alive = false;
  for (const t of s.territories) if (t.owner !== 'rome' && t.owner !== 'egypt') t.owner = null;
  const cap = capitalOf(s, 'egypt');
  const from = s.map.territories[cap].neighbors[0];
  setT(s, cap, 'egypt', 0);
  setT(s, from, 'rome', 300);
  const { state, events } = resolveRound(s, [order('rome', from, cap, 300, 0)], 8, CONFIG);
  assertEqual(state.phase, 'over');
  assertEqual(state.winner, 'rome');
  assert(events.some((e) => e.type === 'victory'));
});

test('Gleiche Eingaben → gleiches Ergebnis; alter Zustand bleibt unverändert', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 12);
  setT(s, b, 'egypt', 9);
  const snapshot = JSON.stringify(s);
  const o = [order('rome', a, b, 12, 0)];
  assertEqual(resolveRound(s, o, 5, CONFIG), resolveRound(s, o, 5, CONFIG));
  assertEqual(JSON.stringify(s), snapshot);
});

// ---------------------------------------------------------------------------
group('Planungsphase (1:30)');

test('Runden-Timer steht auf 1:30 (90 s)', () => {
  assertEqual(CONFIG.roundDurationSec, 90);
  const plan = startPlanning(planningState(), 0);
  assertEqual(timeLeftMs(plan, 0, CONFIG), 90000);
  assertEqual(timeLeftMs(plan, 89999, CONFIG), 1);
  assertEqual(timeLeftMs(plan, 95000, CONFIG), 0);
});

test('Restzeit, Zeitpunkt der Befehle und Ablauf nach Ende der Zeit', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 5);
  setT(s, b, 'rome', 0);
  let plan = startPlanning(s, 10000);
  assertEqual(timeLeftMs(plan, 20000, CONFIG), CONFIG.roundDurationSec * 1000 - 10000);
  const r = planOrder(s, plan, { playerId: 'rome', from: a, to: b, troops: 2 }, 12500, CONFIG);
  assert(r.ok, r.reason);
  assertEqual(r.order.placedAtMs, 2500);
  plan = r.plan;
  const end = 10000 + CONFIG.roundDurationSec * 1000;
  assert(!planOrder(s, plan, { playerId: 'rome', from: a, to: b, troops: 1 }, end + 1000, CONFIG).ok, 'nach Ablauf erlaubt');
  assert(isPlanningOver(s, plan, end, CONFIG));
});

test('„Fertig“ aller Spieler beendet die Planung; Zurücksetzen nur vor „Fertig“', () => {
  const s = planningState();
  const [a, b] = plainNeighborPair(s);
  setT(s, a, 'rome', 5);
  setT(s, b, 'rome', 0);
  let plan = startPlanning(s, 0);
  plan = planOrder(s, plan, { playerId: 'rome', from: a, to: b, troops: 2 }, 1000, CONFIG).plan;
  assertEqual(resetPlayerOrders(plan, 'rome').orders.length, 0);
  for (const p of s.players) plan = markReady(plan, p.id);
  assert(isPlanningOver(s, plan, 2000, CONFIG));
  assertEqual(resetPlayerOrders(plan, 'rome').orders.length, 1, 'nach Fertig zurückgesetzt');
});
