/*
 * Landschaft auf den Feldern: Bodenfarben + kleine Modelle.
 *
 * Regeln für die Übersicht:
 *   - Die Mitte jedes Feldes (Radius CENTER_FREE) bleibt frei → dort stehen
 *     später Fort und Helm.
 *   - Neutrale Felder sind schlicht (1–3 kleine Dinge). Je näher sie an einer
 *     Zivilisation liegen, desto mehr nehmen sie deren Landschaft an.
 *   - Die 3 Nicht-Hauptstadt-Felder jedes Startgebiets bekommen typische Bauten.
 *
 * Alles ist rein optisch – kein Feld hat dadurch einen Spielvorteil.
 */
import * as THREE from 'three';
import { CIVILIZATIONS, getCiv } from '../game/civilizations.js';
import { cornerCell, inwardDir } from '../game/map.js';
import { mulberry32 } from '../game/rng.js';
import { PropLayer } from './props.js';
import { BIOME_COLORS, MAT } from './palette.js';
import { TILE_TOP, tileCenter } from './layout3d.js';

const CENTER_FREE = 0.2;   // freier Radius in der Feldmitte
const EDGE = 0.4;          // Modelle bleiben innerhalb ±EDGE vom Mittelpunkt

/** Wie stark gleicht sich ein neutrales Feld der nächsten Zivilisation an (0..1)? */
function nearestCiv(tile, gridSize) {
  let best = null;
  let bestDist = Infinity;
  for (const civ of CIVILIZATIONS) {
    const c = cornerCell(civ.corner, gridSize);
    const d = Math.hypot(tile.x - c.x, tile.y - c.y);
    if (d < bestDist) { bestDist = d; best = civ; }
  }
  const blend = Math.max(0, 1 - (bestDist - 1.4) / 2.6); // nah an der Ecke → bis 1
  return { civ: best, blend: Math.min(1, blend) };
}

/** Bodenfarbe je Feld (als THREE.Color). */
export function tileBaseColor(tile, gridSize) {
  const rng = mulberry32(5000 + tile.id);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const color = new THREE.Color();
  if (tile.region !== 'neutral') {
    color.setHex(pick(BIOME_COLORS[tile.region]));
  } else {
    color.setHex(pick(BIOME_COLORS.neutral));
    const { civ, blend } = nearestCiv(tile, gridSize);
    const civColor = new THREE.Color(pick(BIOME_COLORS[civ.id]));
    color.lerp(civColor, blend * 0.45);
  }
  color.offsetHSL(0, 0, (rng() - 0.5) * 0.03);
  return color;
}

/** Zufällige, sich nicht überlappende Punkte im Feld (Mitte bleibt frei). */
function scatter(rng, count, minDist = 0.14, avoid = []) {
  const pts = [];
  for (let tries = 0; pts.length < count && tries < 80; tries++) {
    const x = (rng() * 2 - 1) * EDGE;
    const z = (rng() * 2 - 1) * EDGE;
    if (Math.hypot(x, z) < CENTER_FREE + 0.04) continue;
    if (avoid.some((a) => x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1)) continue;
    if (pts.some((p) => Math.hypot(p.x - x, p.z - z) < minDist)) continue;
    pts.push({ x, z });
  }
  return pts;
}

/**
 * Baut alle Landschafts-Modelle.
 * @param {{gridSize:number, tiles:Array}} layout aus createMapLayout()
 * @returns {THREE.Group}
 */
export function createDecorations(layout) {
  const n = layout.gridSize;
  const props = new PropLayer();
  const waters = []; // {x, z, w, d}
  const y0 = TILE_TOP;

  for (const t of layout.tiles) {
    const c = tileCenter(t.x, t.y, n);
    const rng = mulberry32(900 + t.id * 7);
    const put = (type, lx, lz, opts = {}) => props.add(type, c.x + lx, y0, c.z + lz, {
      ry: opts.ry ?? rng() * Math.PI * 2, s: opts.s ?? 0.9 + rng() * 0.25, color: opts.color,
    });

    if (t.region === 'neutral') {
      decorateNeutral(t, n, rng, put);
      continue;
    }

    const civ = getCiv(t.region);
    const corner = cornerCell(civ.corner, n);
    const d = inwardDir(civ.corner);
    const ox = Math.abs(t.x - corner.x);
    const oy = Math.abs(t.y - corner.y);
    // "aussen" zeigt zur Brettkante: −dx in x, −dy in z
    const ctx = { rng, put, out: { x: -d.dx, z: -d.dy }, c, waters, ox, oy };

    if (t.capital) decorateCapital(civ.id, ctx);
    else DECORATE_CIV[civ.id](ctx);
  }

  const group = props.build();
  group.add(createWater(waters));
  return group;
}

// ---- Neutrale Felder -----------------------------------------------------

const NEUTRAL_BASE = ['roundTree', 'bush', 'rock', 'roundTree', 'bush', 'cottage'];
const NEUTRAL_FLAVOR = {
  rome: ['cypress', 'umbrellaPine', 'cottage'],
  egypt: ['palm', 'dune', 'palm'],
  greece: ['olive', 'cypress', 'olive'],
  babylon: ['palm', 'bush', 'reeds'],
};

function decorateNeutral(t, n, rng, put) {
  const { civ, blend } = nearestCiv(t, n);
  const count = 1 + Math.floor(rng() * 3); // 1–3 kleine Dinge
  for (const p of scatter(rng, count)) {
    const list = rng() < blend ? NEUTRAL_FLAVOR[civ.id] : NEUTRAL_BASE;
    put(list[Math.floor(rng() * list.length)], p.x, p.z);
  }
}

// ---- Hauptstadt-Felder (nur Begleitgrün, das Monument kommt aus monuments.js)

function decorateCapital(civId, { put, out }) {
  const corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  if (civId === 'rome') {
    // zwei Pinien in den inneren Ecken
    for (const [sx, sz] of corners.filter(([sx, sz]) => sx !== out.x || sz !== out.z).slice(0, 2)) {
      put('umbrellaPine', sx * 0.4, sz * 0.4, { s: 1.1 });
    }
  } else if (civId === 'egypt') {
    put('palm', -out.x * 0.4, -out.z * 0.4, { s: 1.15 });
    put('palm', out.x * 0.4, -out.z * 0.38, { s: 1 });
    put('palm', -out.x * 0.38, out.z * 0.4, { s: 0.95 });
  }
  // Griechenland & Babylon: Monument füllt das ganze Feld
}

// ---- Startgebiete je Zivilisation ------------------------------------------

/*
 * Für Randfelder des Startgebiets: edgeOut zeigt zur nächsten Brettkante.
 * toLocal(u, v): u = entlang der Kante, v = Richtung Kante (positiv = außen).
 */
function edgeFrame(ctx) {
  const edgeOut = ctx.oy === 0 ? { x: 0, z: ctx.out.z } : { x: ctx.out.x, z: 0 };
  const toLocal = (u, v) => (edgeOut.z !== 0
    ? { x: u, z: v * edgeOut.z }
    : { x: v * edgeOut.x, z: u });
  return { edgeOut, toLocal };
}

/** Wasser-Streifen entlang der Außenkante (v von vFrom bis 0.47). */
function edgeWater(ctx, toLocal, vFrom) {
  const a = toLocal(-0.47, vFrom);
  const b = toLocal(0.47, 0.47);
  ctx.waters.push({
    x: ctx.c.x + (a.x + b.x) / 2,
    z: ctx.c.z + (a.z + b.z) / 2,
    w: Math.abs(b.x - a.x),
    d: Math.abs(b.z - a.z),
  });
  const lo = { x: Math.min(a.x, b.x), z: Math.min(a.z, b.z) };
  const hi = { x: Math.max(a.x, b.x), z: Math.max(a.z, b.z) };
  return { x0: lo.x - 0.04, x1: hi.x + 0.04, z0: lo.z - 0.04, z1: hi.z + 0.04 };
}

/** Liste von Modellen zufällig (aber reproduzierbar) im Feld verteilen. */
function scatterList({ rng, put }, items, avoid = []) {
  scatter(rng, items.length, 0.17, avoid).forEach((p, i) => {
    const isBuilding = /house|House/.test(items[i]);
    put(items[i], p.x, p.z, { ry: isBuilding ? Math.round(rng() * 4) * (Math.PI / 2) : undefined });
  });
}

const DECORATE_CIV = {
  rome(ctx) {
    const { put, ox, oy } = ctx;
    if (ox === 0 && oy === 1) {
      put('domeTemple', 0.24, -0.24, { ry: 0, s: 1 });   // Kuppel-Rundtempel
      put('cypress', -0.32, 0.3);
      put('cypress', -0.36, 0.1);
      put('houseTerracotta', 0.3, 0.28, { ry: 0 });
    } else if (ox === 1 && oy === 1) {
      put('plaza', 0.24, 0.24, { ry: 0, s: 1 });         // gepflasterter Platz
      put('columnRuin', 0.24, 0.24, { s: 1 });
      put('houseTerracotta', -0.28, -0.28, { ry: Math.PI / 2 });
      put('umbrellaPine', 0.3, -0.3);
      put('cypress', -0.34, 0.32);
    } else {
      scatterList(ctx, ['houseTerracotta', 'houseTerracotta', 'umbrellaPine', 'houseTerracotta']);
    }
  },

  egypt(ctx) {
    const { put, ox, oy } = ctx;
    if (ox === 0 && oy === 1) {
      // Nil-Ufer: Wasser an der Außenkante, Boote darauf, Palmen/Schilf am Ufer
      const { toLocal } = edgeFrame(ctx);
      const avoid = edgeWater(ctx, toLocal, 0.12);
      const along = toLocal(1, 0).x !== 0 ? 0 : Math.PI / 2; // Boote entlang der Kante
      for (const u of [-0.24, 0.18]) {
        const p = toLocal(u, 0.3);
        put('boat', p.x, p.z, { ry: along + (u > 0 ? Math.PI : 0), s: 1 });
      }
      scatterList(ctx, ['palm', 'palm', 'reeds'], [avoid]);
    } else if (ox === 1 && oy === 0) {
      scatterList(ctx, ['houseMud', 'houseMud', 'palm', 'obelisk']);
    } else {
      scatterList(ctx, ['dune', 'palm', 'houseMud', 'palm']);
    }
  },

  greece(ctx) {
    const { ox, oy } = ctx;
    if (ox === 0 && oy === 1) scatterList(ctx, ['domeHouse', 'houseWhite', 'cypress', 'cypress']);
    else if (ox === 1 && oy === 0) scatterList(ctx, ['houseWhite', 'houseWhite', 'olive', 'houseWhite']);
    else scatterList(ctx, ['olive', 'olive', 'houseWhite', 'cypress']);
  },

  babylon(ctx) {
    const { put, ox, oy } = ctx;
    if (ox === 1 && oy === 0) {
      // Fluss an der Außenkante, davor zwei Äcker mit Saatreihen
      const { toLocal } = edgeFrame(ctx);
      edgeWater(ctx, toLocal, 0.3);
      const alongRy = toLocal(1, 0).x !== 0 ? 0 : Math.PI / 2;
      for (const u of [-0.27, 0.27]) {
        const f = toLocal(u, -0.02);
        put('plaza', f.x, f.z, { ry: 0, s: 0.55, color: 0x9c8a62 }); // Ackerboden
        for (let i = 0; i < 5; i++) {
          const p = toLocal(u, -0.12 + i * 0.05);
          put('cropRow', p.x, p.z, { ry: alongRy, s: 0.5, color: i % 2 ? 0xd8bc5c : 0x8fb04c });
        }
      }
      const palmPos = toLocal(0, -0.36);
      put('palm', palmPos.x, palmPos.z);
      const reedPos = toLocal(0.05, 0.25);
      put('reeds', reedPos.x, reedPos.z, { s: 1 });
    } else if (ox === 0 && oy === 1) {
      scatterList(ctx, ['houseBrick', 'houseBrick', 'palm', 'bush']);
    } else {
      scatterList(ctx, ['houseBrick', 'palm', 'houseBrick', 'palm']);
    }
  },
};

// ---- Wasserflächen ---------------------------------------------------------

function createWater(rects) {
  const group = new THREE.Group();
  group.name = 'water';
  const mat = new THREE.MeshStandardMaterial({ color: MAT.water, roughness: 0.25, metalness: 0.1 });
  for (const r of rects) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, 0.012, r.d), mat);
    mesh.position.set(r.x, TILE_TOP + 0.002, r.z);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
