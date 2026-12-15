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

/**
 * @param {number} attackers angreifende Truppen (≥ 1)
 * @param {number} defenders echte Verteidiger-Truppen (≥ 0)
 * @param {number} walls     Mauer-Verteidiger (Hauptstadt-Bonus, ≥ 0)
 * @param {number} k         Kampf-Exponent
 * @param {() => number} rng seedbarer Zufall
 * @returns {{ attackersLeft, defendersLeft, attackerLosses, defenderLosses, wallLosses,
 *             attackerWon: boolean, rounds: number }}
 */
export function fight(attackers, defenders, walls, k, rng) {
  let a = attackers;
  let d = defenders;
  let w = walls;
  let rounds = 0;
  while (a > 0 && d + w > 0) {
    rounds++;
    if (rng() < defenderLossChance(a, d + w, k)) {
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
    attackerWon: a > 0,
    rounds,
  };
}
