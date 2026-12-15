/*
 * Kampf in Mini-Runden.
 *
 * In jeder Mini-Runde verliert genau eine Seite 1 Truppe:
 *   Verteidiger verliert mit p = A^k / (A^k + V^k), sonst der Angreifer.
 *   A = aktuelle Angreifer, V = aktuelle Verteidigungsstärke (Mauer + Truppen).
 * Mauer-Verteidiger (Hauptstadt-Bonus) fallen zuerst und erholen sich nach dem Kampf.
 * Zufall nur über den übergebenen seedbaren rng().
 */

/** Chance, dass der Verteidiger in einer Mini-Runde eine Truppe verliert. */
export function defenderLossChance(attackers, defenders, k) {
  if (defenders <= 0) return 1;
  if (attackers <= 0) return 0;
  const a = attackers ** k;
  return a / (a + defenders ** k);
}

/** Verlustchance auf [min, max] begrenzt (begrenzte Zufalls-Odds aus config.js). */
export function boundedChance(p, min = 0, max = 1) {
  return Math.min(max, Math.max(min, p));
}

/**
 * @param {number} attackers angreifende Truppen (≥ 1)
 * @param {number} defenders echte Verteidiger-Truppen (≥ 0)
 * @param {number} walls     Mauer-Verteidiger (Hauptstadt-Bonus, ≥ 0)
 * @param {number} k         Kampf-Exponent
 * @param {() => number} rng seedbarer Zufall
 * @param {object} [opts]
 * @param {number} [opts.chanceMin] untere Grenze der Verlustchance (Standard 0 = unbegrenzt)
 * @param {number} [opts.chanceMax] obere Grenze der Verlustchance (Standard 1)
 * @param {number} [opts.maxAttackerLosses] Übermacht-Regel: bei so vielen Verlusten bricht der
 *        Angreifer ab und zieht sich zurück (Standard: unbegrenzt)
 * @returns {{ attackersLeft, defendersLeft, attackerLosses, defenderLosses, wallLosses,
 *             attackerWon: boolean, retreated: boolean, rounds: number }}
 */
export function fight(attackers, defenders, walls, k, rng, opts = {}) {
  const { chanceMin = 0, chanceMax = 1, maxAttackerLosses = Infinity } = opts;
  let a = attackers;
  let d = defenders;
  let w = walls;
  let rounds = 0;
  let retreated = false;
  while (a > 0 && d + w > 0) {
    if (attackers - a >= maxAttackerLosses) { retreated = true; break; } // Rückzug
    rounds++;
    const p = boundedChance(defenderLossChance(a, d + w, k), chanceMin, chanceMax);
    if (rng() < p) {
      if (w > 0) w--; else d--;
    } else {
      a--;
    }
  }
  return {
    attackersLeft: a,
    defendersLeft: d,
    attackerLosses: attackers - a,
    defenderLosses: defenders - d,
    wallLosses: walls - w,
    attackerWon: a > 0 && !retreated,
    retreated,
    rounds,
  };
}
