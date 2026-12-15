/*
 * Landschafts-Deko auf den Gebieten (rein optisch, kein Spielvorteil).
 *
 * Regeln für die Übersicht:
 *   - Um den Anker jedes Gebiets bleibt Platz frei (Helm, Fort, Monument).
 *   - Deko steht nur im Inneren (Abstand zur Grenze) und nie im Wasser.
 *   - Neutrale Gebiete: schlicht (Bäume, Felsen, kleine Weiler), zur nächsten
 *     Ecke hin im Stil dieser Zivilisation.
 *   - Start-Bases: typische Häuser, Bäume und je ein besonderes Bauwerk.
 */
import * as THREE from 'three';
import { mulberry32 } from '../game/rng.js';
import { PropLayer } from './props.js';
import { biomeOf } from './biomes.js';
import { waterDepth, RIVERS, BAYS, riverPoint } from './water.js';
import { TILE_TOP, uvToLocal } from './layout3d.js';

const MIN_GAP = 0.065;       // Mindestabstand zwischen Deko-Teilen (normiert)
const FREE_ANCHOR = 0.1;     // frei um den Anker (normiert)
const FREE_CAPITAL = 0.17;   // frei um das Monument

const CIV_SETS = {
  rome: ['houseTerracotta', 'houseTerracotta', 'umbrellaPine', 'cypress', 'houseTerracotta', 'umbrellaPine'],
  egypt: ['houseMud', 'palm', 'palm', 'dune', 'houseMud', 'palm'],
  greece: ['houseWhite', 'houseWhite', 'olive', 'cypress', 'olive', 'houseWhite'],
  babylon: ['houseBrick', 'palm', 'field', 'bush', 'houseBrick', 'palm'],
};
const CIV_SPECIAL = { rome: 'domeTemple', egypt: 'obelisk', greece: 'domeHouse', babylon: 'field' };
const NEUTRAL_BASE = ['roundTree', 'roundTree', 'bush', 'rock', 'hamlet', 'roundTree', 'rock'];
const NEUTRAL_FLAVOR = {
  rome: ['cypress', 'umbrellaPine', 'cottage'],
  egypt: ['palm', 'dune', 'palm'],
  greece: ['olive', 'cypress', 'olive'],
  babylon: ['palm', 'bush', 'reeds'],
};

/**
 * @param {object} gen     Ergebnis von generateMap() (Raster, Grenzabstände)
 * @param {object} mapData state.map
 * @returns {THREE.Group}
 */
export function createDecorations(gen, mapData) {
  const N = gen.resolution;
  const props = new PropLayer();
  const cellUV = (i) => (i + 0.5) / N * 2 - 1;

  // Freie Zellen je Gebiet sammeln (mind. 2 Zellen von der Grenze, kein Wasser)
  const cells = mapData.territories.map(() => []);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (gen.distance[i] < 2) continue;
      const u = cellUV(x);
      const v = cellUV(y);
      if (waterDepth(u, v) > -0.03) continue;
      cells[gen.ids[i]].push({ u, v });
    }
  }

  const put = (type, u, v, rng, opts = {}) => {
    const p = uvToLocal(u, v);
    const isBuilding = /house|House|cottage|Temple/.test(type);
    props.add(type, p.x, TILE_TOP, p.z, {
      ry: opts.ry ?? (isBuilding ? Math.round(rng() * 4) * (Math.PI / 2) : rng() * Math.PI * 2),
      s: opts.s ?? 0.9 + rng() * 0.25,
      color: opts.color,
    });
  };

  for (const t of mapData.territories) {
    const info = gen.territories[t.id];
    const rng = mulberry32(900 + t.id * 7);
    const free = t.capitalOf ? FREE_CAPITAL : FREE_ANCHOR;
    const candidates = cells[t.id].filter((c) => Math.hypot(c.u - t.anchor.u, c.v - t.anchor.v) > free);
    const placed = [];

    const pickSpot = () => {
      for (let tries = 0; tries < 40 && candidates.length; tries++) {
        const c = candidates[Math.floor(rng() * candidates.length)];
        if (placed.every((p) => Math.hypot(p.u - c.u, p.v - c.v) >= MIN_GAP)) {
          placed.push(c);
          return c;
        }
      }
      return null;
    };

    const { civ, blend } = biomeOf(t);
    let items;
    if (t.homeOf) {
      const set = CIV_SETS[t.homeOf];
      const n = t.capitalOf ? 3 : Math.max(2, Math.min(6, Math.round(t.area * 150)));
      items = Array.from({ length: n }, () => set[Math.floor(rng() * set.length)]);
      if (t.capitalOf) items = items.map(() => (t.homeOf === 'rome' ? 'umbrellaPine' : t.homeOf === 'greece' ? 'cypress' : 'palm'));
      if (info.baseIndex === 3) items[0] = CIV_SPECIAL[t.homeOf];
    } else {
      const n = Math.max(1, Math.min(4, Math.round(t.area * 90)));
      items = Array.from({ length: n }, () => {
        const list = rng() < blend ? NEUTRAL_FLAVOR[civ] : NEUTRAL_BASE;
        return list[Math.floor(rng() * list.length)];
      });
    }

    for (const type of items) {
      const spot = pickSpot();
      if (!spot) break;
      if (type === 'hamlet') {
        // kleiner Weiler: 2–3 Hütten dicht beieinander
        const k = 2 + Math.floor(rng() * 2);
        for (let j = 0; j < k; j++) {
          put('cottage', spot.u + (rng() - 0.5) * 0.05, spot.v + (rng() - 0.5) * 0.05, rng, { s: 0.75 });
        }
      } else if (type === 'field') {
        // Acker mit Saatreihen
        put('plaza', spot.u, spot.v, rng, { ry: 0, s: 0.55, color: 0x9c8a62 });
        for (let r = 0; r < 4; r++) {
          put('cropRow', spot.u, spot.v - 0.024 + r * 0.016, rng, { ry: 0, s: 0.5, color: r % 2 ? 0xd8bc5c : 0x8fb04c });
        }
      } else {
        put(type, spot.u, spot.v, rng);
      }
    }
  }

  // Boote auf Flüssen und in der Bucht, Schilf am Ufer
  const rng = mulberry32(31337);
  for (const river of RIVERS) {
    for (const k of [0.18, 0.5, 0.82]) {
      const p = riverPoint(river, k);
      put('boat', p.u, p.v, rng, { ry: -p.angle + (rng() < 0.5 ? Math.PI : 0), s: 0.95 });
    }
  }
  for (const b of BAYS) {
    put('boat', b.u + b.r * 0.55, b.v - b.r * 0.1, rng, { ry: Math.PI / 2, s: 1 });
  }

  return props.build();
}
