/*
 * Höhenprofil der Karte: sanfte Hügel und kleine Berge (rein optisch, kein Spieleffekt).
 *
 *   - Jedes Gebiet bekommt je Symmetrie-Klasse ein Relief: flach, Hügel oder Berg
 *     (gespiegelte Gebiete sehen gleich aus).
 *   - Um Anker (Helm/Fort), Hauptstädte, Wasser und den Kartenrand bleibt es flach,
 *     damit Truppen, Städte und Grenzen gut lesbar bleiben.
 *   - Für schnelle Abfragen wird die Höhe einmal auf ein Raster gerechnet und dann
 *     weich interpoliert (heightAt).
 *
 * Höhen in 3D-Einheiten über der Kartenoberfläche (TILE_TOP).
 */
import { mulberry32 } from '../game/rng.js';
import { waterDepth } from './water.js';
import { mapLabels } from './mapLabels.js';

const GRID = 256;             // Auflösung des Höhenrasters
const MAX_HEIGHT = 0.5;

const smooth = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

/**
 * @param {object} gen     generateMap() (Raster, Grenzabstände)
 * @param {object} mapData state.map
 */
export function createTerrain(gen, mapData) {
  const N = gen.resolution;
  const cellUV = (i) => (i + 0.5) / N * 2 - 1;

  // --- 1) Relief je Gebiet und Lage der Gipfel ---------------------------------------
  // Bester Gipfelplatz: Zelle weit weg von Grenze UND Anker
  const bestSpot = mapData.territories.map(() => null);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const t = mapData.territories[gen.ids[i]];
      const u = cellUV(x);
      const v = cellUV(y);
      const da = Math.hypot(u - t.anchor.u, v - t.anchor.v);
      if (da < 0.13) continue;
      const score = gen.distance[i] + Math.min(da, 0.25) * 10;
      const b = bestSpot[t.id];
      if (!b || score > b.score) bestSpot[t.id] = { u, v, score, room: gen.distance[i] / N * 2 };
    }
  }

  const bumps = []; // { u, v, r, h, ridge }
  for (const t of mapData.territories) {
    if (t.capitalOf) continue;
    const rng = mulberry32(777 + t.cls * 53);
    const roll = rng();
    const spot = bestSpot[t.id];
    if (!spot) continue;
    let kind;
    if (t.homeOf) kind = roll < 0.35 ? 'hills' : 'flat';
    else kind = roll < 0.45 ? 'mountain' : roll < 0.85 ? 'hills' : 'flat';

    if (kind === 'mountain') {
      const r = Math.max(0.07, Math.min(0.14, spot.room * 1.6));
      bumps.push({ u: spot.u, v: spot.v, r, h: 0.28 + rng() * 0.18, ridge: 1 });
      // Nebengipfel
      const a = rng() * Math.PI * 2;
      bumps.push({ u: spot.u + Math.cos(a) * r * 0.7, v: spot.v + Math.sin(a) * r * 0.7, r: r * 0.6, h: 0.14 + rng() * 0.08, ridge: 1 });
    } else if (kind === 'hills') {
      const n = 2 + Math.floor(rng() * 2);
      for (let k = 0; k < n; k++) {
        const a = rng() * Math.PI * 2;
        const d = rng() * spot.room * 0.8;
        bumps.push({ u: spot.u + Math.cos(a) * d, v: spot.v + Math.sin(a) * d, r: 0.05 + rng() * 0.04, h: 0.05 + rng() * 0.06, ridge: 0 });
      }
    }
  }
  const anchors = mapData.territories.map((t) => ({ u: t.anchor.u, v: t.anchor.v, r: t.capitalOf ? 0.2 : 0.085 }));
  const labels = mapLabels(mapData); // unter Namen bleibt das Gelände flach

  // --- 2) Rohe Höhenfunktion ------------------------------------------------------
  function rawHeight(u, v) {
    // leichtes Wellen-Gelände überall (gefaltet → spiegelsymmetrisch)
    const fu = Math.abs(u);
    const fv = Math.abs(v);
    let h = 0.018 * (Math.sin(fu * 9.1 + 1.3) * Math.sin(fv * 7.7 + 0.4) + 1);
    for (const b of bumps) {
      const d2 = ((u - b.u) ** 2 + (v - b.v) ** 2) / (b.r * b.r);
      if (d2 > 4) continue;
      let k = Math.exp(-d2 * 1.6);
      if (b.ridge) {
        // felsige Struktur: Rillen, die zur Spitze zusammenlaufen
        const ang = Math.atan2(v - b.v, u - b.u);
        k *= 0.82 + 0.18 * Math.sin(ang * 7 + b.u * 40);
      }
      h += b.h * k;
    }
    // flach halten: Anker, Wasser, Kartenrand
    let flat = 1;
    for (const a of anchors) {
      const d = Math.hypot(u - a.u, v - a.v);
      if (d < a.r * 1.8) flat = Math.min(flat, smooth(a.r * 0.6, a.r * 1.8, d));
    }
    for (const l of labels) {
      const dx = Math.max(0, Math.abs(u - l.u) - l.halfW);
      const dy = Math.max(0, Math.abs(v - l.v) - l.halfH);
      const d = Math.hypot(dx, dy);
      if (d < 0.05) flat = Math.min(flat, smooth(0.005, 0.05, d));
    }
    flat *= smooth(-0.005, 0.05, -waterDepth(u, v));
    flat *= smooth(0, 0.07, 1 - Math.max(fu, fv));
    return Math.min(MAX_HEIGHT, h * flat);
  }

  // --- 3) Raster + weiche Abfrage -------------------------------------------------
  const grid = new Float32Array((GRID + 1) * (GRID + 1));
  for (let y = 0; y <= GRID; y++) {
    for (let x = 0; x <= GRID; x++) grid[y * (GRID + 1) + x] = rawHeight(x / GRID * 2 - 1, y / GRID * 2 - 1);
  }

  /** Höhe an (u, v), bilinear interpoliert. */
  function heightAt(u, v) {
    const gx = Math.max(0, Math.min(GRID - 1e-6, (u + 1) / 2 * GRID));
    const gy = Math.max(0, Math.min(GRID - 1e-6, (v + 1) / 2 * GRID));
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const W = GRID + 1;
    const a = grid[y0 * W + x0];
    const b = grid[y0 * W + x0 + 1];
    const c = grid[(y0 + 1) * W + x0];
    const d = grid[(y0 + 1) * W + x0 + 1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }

  /** Steilheit an (u, v) (0 = flach), für Felsfarbe und Deko-Auswahl. */
  function slopeAt(u, v) {
    const e = 2 / GRID;
    return Math.hypot(heightAt(u + e, v) - heightAt(u - e, v), heightAt(u, v + e) - heightAt(u, v - e)) / (2 * e * 3.5);
  }

  const peaks = bumps.filter((b) => b.ridge && b.h > 0.25);
  return { heightAt, slopeAt, peaks, maxHeight: MAX_HEIGHT };
}
