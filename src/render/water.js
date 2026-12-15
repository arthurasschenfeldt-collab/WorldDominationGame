/*
 * Gewässer auf der Karte (rein optisch, kein Spieleffekt):
 *   Ägypten: Nil entlang der Ostkante, Babylon: Euphrat entlang der Südkante,
 *   Griechenland: kleine Meeresbucht an der Westkante.
 * Angaben in normierten Kartenkoordinaten (u, v ∈ [−1, 1]).
 */

export const RIVERS = [
  { name: 'Nil', width: 0.055, points: [[0.95, -1.02], [0.92, -0.82], [0.955, -0.6], [0.91, -0.4], [0.935, -0.2]] },
  { name: 'Euphrat', width: 0.05, points: [[0.15, 0.94], [0.35, 0.91], [0.55, 0.95], [0.78, 0.92], [1.02, 0.95]] },
];

export const BAYS = [
  { name: 'Ägäis-Bucht', u: -1.04, v: 0.42, r: 0.15 },
];

/** Abstand eines Punktes zu einer Strecke. */
function segDist(u, v, [u1, v1], [u2, v2]) {
  const du = u2 - u1;
  const dv = v2 - v1;
  const t = Math.max(0, Math.min(1, ((u - u1) * du + (v - v1) * dv) / (du * du + dv * dv)));
  return Math.hypot(u - (u1 + t * du), v - (v1 + t * dv));
}

/**
 * Wie „nass“ ist der Punkt? > 0 = Wasser (Wert = Abstand zum Ufer, normiert),
 * ≤ 0 = Land (negativer Abstand zum Wasser).
 */
export function waterDepth(u, v) {
  let best = -Infinity;
  for (const r of RIVERS) {
    let d = Infinity;
    for (let i = 0; i < r.points.length - 1; i++) d = Math.min(d, segDist(u, v, r.points[i], r.points[i + 1]));
    best = Math.max(best, r.width / 2 - d);
  }
  for (const b of BAYS) best = Math.max(best, b.r - Math.hypot(u - b.u, v - b.v));
  return best;
}

/** Punkte auf der Flussmitte (für Boote). t ∈ [0, 1] entlang des Flusses. */
export function riverPoint(river, t) {
  const pts = river.points;
  const seg = Math.min(pts.length - 2, Math.floor(t * (pts.length - 1)));
  const local = t * (pts.length - 1) - seg;
  const [u1, v1] = pts[seg];
  const [u2, v2] = pts[seg + 1];
  return { u: u1 + (u2 - u1) * local, v: v1 + (v2 - v1) * local, angle: Math.atan2(v2 - v1, u2 - u1) };
}
