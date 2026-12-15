/*
 * Tests: Zufall, Karte, Startzustand, Forts, Sichtbarkeit.
 */
import { group, test, assert, assertEqual } from './harness.js';
import { CONFIG, planningState, setT, capitalOf } from './helpers.js';
import { mulberry32 } from '../src/game/rng.js';
import { generateMap } from '../src/game/mapgen.js';
import { CIVILIZATIONS } from '../src/game/civilizations.js';
import {
  createInitialState, totalTroops, placeFort, canPlaceFort, autoPlaceAllForts, defenseOf,
} from '../src/game/state.js';
import { availableTroops, validateOrder } from '../src/game/orders.js';
import { visibleTroopIds, viewFor } from '../src/game/visibility.js';

// ---------------------------------------------------------------------------
group('Zufall (mulberry32)');

test('Gleicher Seed ergibt dieselbe Zahlenfolge', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 20; i++) assertEqual(a(), b());
});

test('Zahlen liegen zwischen 0 und 1', () => {
  const r = mulberry32(7);
  for (let i = 0; i < 1000; i++) {
    const x = r();
    assert(x >= 0 && x < 1, 'außerhalb [0,1): ' + x);
  }
});

// ---------------------------------------------------------------------------
group('Karte');

const map = generateMap(CONFIG);

test('Karte hat rund 45 Gebiete, je Zivilisation 7 in der Start-Base inkl. 1 Hauptstadt', () => {
  assert(map.territories.length >= 40, 'zu wenige Gebiete: ' + map.territories.length);
  for (const civ of CIVILIZATIONS) {
    const base = map.territories.filter((t) => t.homeOf === civ.id);
    assertEqual(base.length, CONFIG.baseTerritories, civ.id + ' Base-Größe');
    assertEqual(base.filter((t) => t.capitalOf === civ.id).length, 1, civ.id + ' Hauptstädte');
  }
});

test('Hauptstädte liegen in der festen Ecke ihrer Zivilisation', () => {
  const expect = { nw: [-1, -1], ne: [1, -1], sw: [-1, 1], se: [1, 1] };
  for (const civ of CIVILIZATIONS) {
    const cap = map.territories.find((t) => t.capitalOf === civ.id);
    const [su, sv] = expect[civ.corner];
    assert(Math.sign(cap.anchor.u) === su && Math.sign(cap.anchor.v) === sv, civ.id + ' falsche Ecke');
    assert(Math.abs(cap.anchor.u) > 0.6 && Math.abs(cap.anchor.v) > 0.6, civ.id + ' nicht in der Ecke');
  }
});

test('Nachbarschaft ist gegenseitig und jedes Gebiet hat Nachbarn', () => {
  for (const t of map.territories) {
    assert(t.neighbors.length > 0, t.name + ' hat keine Nachbarn');
    for (const n of t.neighbors) assert(map.territories[n].neighbors.includes(t.id), `${t.id}↔${n} einseitig`);
  }
});

test('Alle Gebiete sind über Nachbarn erreichbar (eine Landmasse)', () => {
  const seen = new Set([0]);
  const queue = [0];
  while (queue.length) for (const n of map.territories[queue.shift()].neighbors) if (!seen.has(n)) { seen.add(n); queue.push(n); }
  assertEqual(seen.size, map.territories.length);
});

test('Jedes Gebiet ist ein zusammenhängendes Stück', () => {
  const N = map.resolution;
  const firstCell = new Map();
  for (let i = 0; i < N * N; i++) if (!firstCell.has(map.ids[i])) firstCell.set(map.ids[i], i);
  const counts = new Map();
  for (let i = 0; i < N * N; i++) counts.set(map.ids[i], (counts.get(map.ids[i]) || 0) + 1);
  for (const [id, start] of firstCell) {
    const seen = new Uint8Array(N * N);
    const stack = [start];
    seen[start] = 1;
    let size = 0;
    while (stack.length) {
      const i = stack.pop();
      size++;
      const x = i % N;
      for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) {
        if (j >= 0 && j < N * N && !seen[j] && map.ids[j] === id) { seen[j] = 1; stack.push(j); }
      }
    }
    assertEqual(size, counts.get(id), `Gebiet ${id} ist zerstückelt`);
  }
});

test('Faire Karte: alle Start-Bases sind gleich groß (Spiegel-Symmetrie)', () => {
  const sizes = CIVILIZATIONS.map((c) => map.territories
    .filter((t) => t.homeOf === c.id).map((t) => t.area).sort().join(','));
  for (const s of sizes) assertEqual(s, sizes[0]);
});

test('Gebiete haben unterschiedliche Größen', () => {
  const areas = map.territories.map((t) => t.area);
  assert(Math.max(...areas) / Math.min(...areas) >= 1.5, 'zu gleichförmig');
});

test('Gleicher mapSeed ergibt exakt dieselbe Karte', () => {
  const again = generateMap(CONFIG);
  assertEqual(Array.from(again.ids.slice(0, 2000)), Array.from(map.ids.slice(0, 2000)));
});

// ---------------------------------------------------------------------------
group('Startzustand');

test('Alle Spieler starten mit derselben Gesamt-Truppenzahl', () => {
  const s = createInitialState(CONFIG);
  for (const c of CIVILIZATIONS) assertEqual(totalTroops(s, c.id), CONFIG.startTroopsTotal, c.id);
});

test('Mitte ist neutral: überwiegend 0 Truppen, sonst höchstens schwach', () => {
  const s = createInitialState(CONFIG);
  const neutral = s.territories.filter((t) => t.owner === null);
  assert(neutral.length >= 12, 'zu wenige neutrale Gebiete');
  assert(neutral.filter((t) => t.troops === 0).length > neutral.length / 2, 'nicht überwiegend 0');
  assert(neutral.every((t) => t.troops <= CONFIG.neutralWeakMax), 'neutrale Truppen zu stark');
});

test('Produktion: Hauptstadt und große Gebiete produzieren mehr', () => {
  const s = createInitialState(CONFIG);
  for (const t of s.map.territories) {
    if (t.capitalOf) assertEqual(t.production, CONFIG.capitalProduction, t.name);
    else assert([CONFIG.productionBase, CONFIG.productionLarge].includes(t.production), t.name);
  }
  assert(s.map.territories.some((t) => !t.capitalOf && t.production === CONFIG.productionLarge), 'kein großes Gebiet');
});

test('Zustand ist reines JSON (verlustfrei speicherbar)', () => {
  const s = createInitialState(CONFIG);
  assertEqual(JSON.parse(JSON.stringify(s)), s);
});

// ---------------------------------------------------------------------------
group('Forts');

test('Fort nicht auf der Hauptstadt und nicht auf fremdem Gebiet', () => {
  const s = createInitialState(CONFIG);
  assert(!canPlaceFort(s, 'rome', capitalOf(s, 'rome')).ok, 'Hauptstadt erlaubt');
  const egyptBase = s.map.territories.find((t) => t.homeOf === 'egypt' && !t.capitalOf).id;
  assert(!canPlaceFort(s, 'rome', egyptBase).ok, 'fremdes Gebiet erlaubt');
});

test('Jeder Spieler setzt 2 Forts, danach beginnt die Planung; Truppen bleiben gleich', () => {
  const s0 = createInitialState(CONFIG);
  const s = autoPlaceAllForts(s0, CONFIG);
  assertEqual(s.phase, 'planning');
  for (const c of CIVILIZATIONS) {
    const forts = s.territories.filter((t) => t.owner === c.id && t.fort);
    assertEqual(forts.length, CONFIG.fortsPerPlayer, c.id);
    assertEqual(totalTroops(s, c.id), CONFIG.startTroopsTotal, c.id + ' Truppen');
  }
});

test('Ein drittes Fort ist nicht erlaubt', () => {
  let s = createInitialState(CONFIG);
  const base = s.map.territories.filter((t) => t.homeOf === 'rome' && !t.capitalOf).map((t) => t.id);
  s = placeFort(s, 'rome', base[0], CONFIG);
  s = placeFort(s, 'rome', base[1], CONFIG);
  assert(!canPlaceFort(s, 'rome', base[2]).ok, 'drittes Fort erlaubt');
});

test('Fort hat feste Grundstärke 10 (+ bewegliche Truppen)', () => {
  assertEqual(CONFIG.fortBaseStrength, 10);
  const s = autoPlaceAllForts(createInitialState(CONFIG), CONFIG);
  const fort = s.territories.find((t) => t.owner === 'rome' && t.fort);
  const d = defenseOf(s, fort.id, CONFIG);
  assertEqual(d.walls, CONFIG.fortBaseStrength);
  assertEqual(d.troops, fort.troops);
  assertEqual(d.total, CONFIG.fortBaseStrength + fort.troops);
});

test('Truppen über der Grundstärke ziehen normal aus dem Fort', () => {
  const s = autoPlaceAllForts(createInitialState(CONFIG), CONFIG);
  const fort = s.territories.find((t) => t.owner === 'rome' && t.fort && t.troops > 0);
  const to = s.map.territories[fort.id].neighbors[0];
  assertEqual(availableTroops(s, [], 'rome', fort.id), fort.troops, 'alle Truppen über der Grundstärke 10 verfügbar');
  const res = validateOrder(s, [], { playerId: 'rome', from: fort.id, to, troops: fort.troops }, CONFIG);
  assert(res.ok, res.reason);
  assert(!validateOrder(s, [], { playerId: 'rome', from: fort.id, to, troops: fort.troops + 1 }, CONFIG).ok,
    'Grundstärke darf nicht ziehen');
});

// ---------------------------------------------------------------------------
group('Sichtbarkeit (Nebel)');

test('Eigene und angrenzende Truppen sichtbar, entfernte nicht', () => {
  const s = createInitialState(CONFIG);
  const vis = visibleTroopIds(s, 'rome');
  const romeCap = capitalOf(s, 'rome');
  const babylonCap = capitalOf(s, 'babylon');
  assert(vis.has(romeCap), 'eigene Hauptstadt unsichtbar');
  for (const n of s.map.territories[romeCap].neighbors) assert(vis.has(n), 'Nachbar unsichtbar');
  assert(!vis.has(babylonCap), 'ferne Hauptstadt sichtbar');
});

test('Sicht eines Spielers verbirgt fremde Truppenzahlen (null), Besitzer bleibt sichtbar', () => {
  const s = createInitialState(CONFIG);
  const view = viewFor(s, 'rome');
  const far = view[capitalOf(s, 'babylon')];
  assertEqual(far.troops, null);
  assertEqual(far.owner, 'babylon');
  assertEqual(far.troopsVisible, false);
});

test('Zuschauer (kein Spieler) sieht alles', () => {
  const s = createInitialState(CONFIG);
  assertEqual(visibleTroopIds(s, null).size, s.territories.length);
});

test('Neues Nachbargebiet wird nach Eroberung sichtbar', () => {
  const s = planningState();
  const romeCap = capitalOf(s, 'rome');
  const far = s.map.territories.find((t) => !t.homeOf && !visibleTroopIds(s, 'rome').has(t.id));
  setT(s, far.neighbors[0], 'rome', 1);
  assert(visibleTroopIds(s, 'rome').has(far.id), 'nicht sichtbar geworden');
  assert(visibleTroopIds(s, 'rome').has(romeCap));
});
