/*
 * ai.js – Planung der 3 KI-Gegner (Grundlage: DeepSeek-Entwurf, geprüft und korrigiert).
 *
 * Reine Logik: kein DOM, kein Three.js, kein Math.random(), keine Uhr.
 * Alle Werte (Schwellen, Reserven, Befehls-Limits, Klickzeiten) stehen in config.ai.
 *
 * Persönlichkeiten (GAME_DESIGN Kapitel 11):
 *   aggressive  – greift früh und oft an, schon ab ca. 1:1, klickt früh
 *   cautious    – greift nur mit klarer Überzahl an, verstärkt Grenzen, Hauptstadt und Forts, klickt spät
 *   opportunist – sucht schwache Felder (0–2) und geschwächte Gegner, schnappt neutrale Felder
 *
 * Die KI nutzt dieselbe Befehls-Schnittstelle wie der Mensch (addOrder → validateOrder).
 * Sie sieht nur, was ein Spieler auch sieht: Sie bewertet ausschließlich Nachbarn eigener
 * Gebiete, und deren Truppen sind laut Nebel-Regel sichtbar.
 *
 * Korrekturen gegenüber dem Entwurf:
 *   - Fort-Truppen sind komplett beweglich (die 15 stehen nie in troops) → kein Abzug von 15.
 *   - defenseOf liefert troops/effective (kein rawTroops), es gibt kein wallBreached.
 *   - Angriffe und Verstärkungen teilen sich EINE Befehlsliste → keine doppelt verplanten Truppen.
 *   - Jeder Befehl geht durch addOrder (gleiche Prüfung wie beim Menschen).
 *   - Hinterland-Truppen wandern schrittweise zur Front (alle Persönlichkeiten), statt liegenzubleiben.
 */
import { CIVILIZATIONS } from './civilizations.js';
import { defenseOf, getPlayer, territoriesOf } from './state.js';
import { addOrder, availableTroops } from './orders.js';
import { mulberry32 } from './rng.js';

/** Schwierigkeits-Werte aus config.ai.levels (Rückfall: normal). */
function levelOf(config, difficulty) {
  return config.ai.levels[difficulty] ?? config.ai.levels.normal;
}

/** Simulierter Klickzeitpunkt (ms in der Planungsphase) je Persönlichkeit (Annahme A5). */
function clickTimeMs(personality, level, config, rng) {
  const [lo, hi] = config.ai.clickWindow[personality] ?? [0.3, 0.7];
  const frac = lo + rng() * (hi - lo) + (rng() * 2 - 1) * level.clickSpread;
  const total = config.roundDurationSec * 1000;
  return Math.floor(Math.max(0, Math.min(0.98, frac)) * total);
}

/** Abstand jedes eigenen Gebiets zur Front (0 = grenzt an fremdes/neutrales Gebiet). */
function frontDistance(state, playerId) {
  const dist = new Map();
  const queue = [];
  for (const id of territoriesOf(state, playerId)) {
    if (state.map.territories[id].neighbors.some((n) => state.territories[n].owner !== playerId)) {
      dist.set(id, 0);
      queue.push(id);
    }
  }
  while (queue.length) {
    const id = queue.shift();
    for (const n of state.map.territories[id].neighbors) {
      if (state.territories[n].owner === playerId && !dist.has(n)) {
        dist.set(n, dist.get(id) + 1);
        queue.push(n);
      }
    }
  }
  return dist;
}

/** Bedrohung eines eigenen Gebiets: stärkster gegnerischer Nachbar (neutral greift nie an). */
function threatOf(state, id, playerId) {
  let max = 0;
  for (const n of state.map.territories[id].neighbors) {
    const t = state.territories[n];
    if (t.owner && t.owner !== playerId) max = Math.max(max, t.troops);
  }
  return max;
}

/** Wie attraktiv ist ein Angriffsziel? Höher = besser. */
function scoreTarget(state, to, personality, config) {
  const t = state.territories[to];
  const info = state.map.territories[to];
  const def = defenseOf(state, to, config);
  const bonus = config.ai.score;
  let score = def.total === 0 ? bonus.empty : Math.max(0, bonus.weakBase - def.total);
  if (def.resting > 0) score += bonus.resting;        // Zzz-Malus nutzen
  if (info.production >= 2) score += bonus.production;
  if (t.owner) score += bonus.enemy;                   // Gegner schwächen
  if (info.capitalOf && info.capitalOf === t.owner) score += bonus.capital; // Hauptstadt-Fall = Sieg über diesen Gegner
  if (personality === 'opportunist') {
    if (def.total <= 2) score += bonus.opportunistWeak;
    if (!t.owner) score += bonus.opportunistNeutral;
  }
  return score;
}

/**
 * Plant alle Befehle einer KI für eine Runde.
 * @param {object} state        Zustand in phase 'planning'
 * @param {string} playerId     Zivilisation der KI
 * @param {string} personality  'aggressive' | 'cautious' | 'opportunist'
 * @param {string} difficulty   'easy' | 'normal' | 'hard'
 * @param {Array}  orders       bereits geplante Befehle (aller Spieler) – werden fortgeführt
 * @param {object} config       CONFIG
 * @param {() => number} rng    seedbarer Zufall
 * @returns {Array} neue Befehlsliste (alte + neue Befehle dieser KI)
 */
export function planAiOrders(state, playerId, personality, difficulty, orders, config, rng) {
  if (!state || state.phase !== 'planning') return orders;
  const player = getPlayer(state, playerId);
  if (!player || !player.alive) return orders;
  const level = levelOf(config, difficulty);
  let list = orders;
  let count = 0;

  /** Befehl über die gemeinsame Schnittstelle setzen. */
  const place = (from, to, troops) => {
    if (count >= level.maxOrders || troops < 1) return false;
    const res = addOrder(state, list, {
      playerId, from, to, troops, placedAtMs: clickTimeMs(personality, level, config, rng),
    }, config);
    if (!res.ok) return false;
    list = res.orders;
    count++;
    return true;
  };
  const avail = (id) => availableTroops(state, list, playerId, id);

  // Reserve, die auf einem Gebiet bleiben soll (gegen Gegenangriffe)
  const reserveOf = (id) => {
    if (personality !== 'cautious') return 0;
    const t = state.territories[id];
    const important = state.map.territories[id].capitalOf === playerId || t.fort;
    const base = Math.ceil(t.troops * level.cautiousReserve);
    return important ? Math.max(base, Math.ceil(threatOf(state, id, playerId) * 0.5)) : base;
  };

  // --- 1) Angriffe ----------------------------------------------------------------
  const threshold = level.threshold[personality] ?? 1.2;
  const candidates = [];
  for (const from of territoriesOf(state, playerId)) {
    for (const to of state.map.territories[from].neighbors) {
      if (state.territories[to].owner === playerId) continue;
      const def = defenseOf(state, to, config);
      const need = Math.max(config.minAttackTroops, Math.ceil(def.total * threshold) + (def.total > 0 ? 1 : 0));
      candidates.push({ from, to, need, score: scoreTarget(state, to, personality, config) + rng() * 0.5 });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const usedTargets = new Set();
  for (let pass = 0; pass < candidates.length && count < level.maxOrders; pass++) {
    // aus den besten topN Kandidaten einen per Zufall wählen (leichte KI streut mehr)
    const open = candidates.filter((c) => !usedTargets.has(c.to) && avail(c.from) - reserveOf(c.from) >= c.need);
    if (!open.length) break;
    const pick = open[Math.floor(rng() * Math.min(level.topN, open.length))];
    const spare = avail(pick.from) - reserveOf(pick.from);
    // Aggressiv schickt alles Verfügbare, die anderen etwas Überschuss über dem Bedarf
    const send = personality === 'aggressive' ? spare : Math.min(spare, Math.ceil(pick.need * level.overkill));
    usedTargets.add(pick.to);
    place(pick.from, pick.to, send);
  }

  // --- 1b) Gebündelter Angriff: mehrere eigene Nachbarn greifen ein starkes Ziel gemeinsam an
  //         (z. B. eine Hauptstadt), wenn keiner allein genug hat. Nicht bei „vorsichtig“.
  if (personality !== 'cautious') {
    const targets = [...new Set(candidates.map((c) => c.to))].filter((to) => !usedTargets.has(to))
      .map((to) => ({ to, score: scoreTarget(state, to, personality, config) }))
      .sort((a, b) => b.score - a.score);
    for (const { to } of targets) {
      if (count >= level.maxOrders) break;
      const def = defenseOf(state, to, config);
      const need = Math.ceil(def.total * threshold) + 1;
      const sources = state.map.territories[to].neighbors
        .filter((n) => state.territories[n].owner === playerId && avail(n) - reserveOf(n) > 0)
        .sort((a, b) => avail(b) - avail(a));
      const sum = sources.reduce((acc, n) => acc + avail(n) - reserveOf(n), 0);
      if (sources.length < 2 || sum < need || count + sources.length > level.maxOrders) continue;
      usedTargets.add(to);
      for (const n of sources) place(n, to, avail(n) - reserveOf(n));
    }
  }

  // --- 2) Truppen sammeln: Hinterland → Richtung Front, Vorsichtige stärken bedrohte Grenzen ---
  const dist = frontDistance(state, playerId);
  // große Truppenstapel zuerst (das Befehls-Budget ist begrenzt)
  const sources = territoriesOf(state, playerId).sort((a, b) => avail(b) - avail(a) || a - b);
  for (const from of sources) {
    if (count >= level.maxOrders) break;
    const d = dist.get(from);
    const spare = avail(from) - reserveOf(from);
    if (spare < 1) continue;
    if (d !== undefined && d > 0) {
      // einen Schritt näher an die Front; bei mehreren: das am stärksten bedrohte Ziel
      const steps = state.map.territories[from].neighbors
        .filter((n) => dist.get(n) === d - 1)
        .sort((a, b) => threatOf(state, b, playerId) - threatOf(state, a, playerId) || a - b);
      if (steps.length) place(from, steps[0], spare);
    } else if (personality === 'cautious' && d === 0 && threatOf(state, from, playerId) === 0) {
      // Front nur gegen Neutrale: Überschuss an eine bedrohte Nachbar-Grenze abgeben
      const target = state.map.territories[from].neighbors
        .filter((n) => state.territories[n].owner === playerId && threatOf(state, n, playerId) > state.territories[n].troops)
        .sort((a, b) => threatOf(state, b, playerId) - threatOf(state, a, playerId))[0];
      if (target !== undefined) place(from, target, Math.floor(spare / 2));
    }
  }
  return list;
}

/** Persönlichkeit je KI: Reihenfolge der Zivilisationen ohne den Menschen (config.ai.personalities). */
export function aiPersonalities(humanId, config) {
  const ais = CIVILIZATIONS.map((c) => c.id).filter((id) => id !== humanId);
  return Object.fromEntries(ais.map((id, i) => [id, config.ai.personalities[i % config.ai.personalities.length]]));
}

/**
 * Befehle aller lebenden KIs einer Runde (humanId = null → alle 4 sind KIs, z. B. beim Zuschauen).
 * Deterministisch: gleicher Zustand + Seed → gleiche Befehle.
 */
export function planAllAiOrders(state, humanId, seed, config, orders = []) {
  const rng = mulberry32(seed);
  const personalities = aiPersonalities(humanId, config);
  let list = orders;
  for (const p of state.players) {
    if (!p.alive || p.id === humanId) continue;
    list = planAiOrders(state, p.id, personalities[p.id], config.ai.difficulty, list, config, rng);
  }
  return list;
}
