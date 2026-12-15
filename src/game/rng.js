/*
 * Seedbarer Zufall (mulberry32). Einzige erlaubte Zufallsquelle in /src/game/.
 * Gleicher Seed → gleiche Zahlenfolge → reproduzierbare Partien (wichtig für Multiplayer).
 */

/** Liefert eine Funktion, die bei jedem Aufruf eine Zahl in [0, 1) zurückgibt. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ganze Zufallszahl von min bis max (beide inklusive). */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
