/*
 * Landschafts-Deko auf den Gebieten (rein optisch, kein Spielvorteil).
 *
 * Regeln für die Übersicht:
 *   - Um den Anker jedes Gebiets bleibt Platz frei (Helm, Fort).
 *   - Deko steht nur im Inneren (Abstand zur Grenze) und nie im Wasser.
 *   - Alles steht auf der Geländehöhe (terrain.heightAt).
 *   - Berge: Felsen und Nadelbäume an den Flanken; Steilhänge bekommen keine Häuser.
 *   - Neutrale Gebiete: Baumgruppen, Weiler, Gehöfte, Felsen – je nach Größe mehr oder weniger.
 *   - Start-Bases: Häusergruppen und Natur im Stil der Zivilisation.
 *   - Hauptstädte: eigene Miniatur-Städte (cities.js).
 */
import { CONFIG } from '../game/config.js';
import { mulberry32 } from '../game/rng.js';
import { PropLayer } from './props.js';
import { biomeOf } from './biomes.js';
import { waterDepth, RIVERS, BAYS, riverPoint } from './water.js';
import { TILE_TOP, uvToLocal } from './layout3d.js';
import { addCities } from './cities.js';
import { mapLabels, onLabel } from './mapLabels.js';

const MIN_GAP = 0.045;      // Mindestabstand zwischen Deko-Gruppen (normiert)
const FREE_ANCHOR = 0.085;  // frei um den Anker (normiert)

const CIV_SETS = {
  rome: ['village', 'villa', 'grove', 'umbrellaPine', 'cypress', 'houseTerracotta'],
  egypt: ['village', 'palmGrove', 'dune', 'houseMud', 'palm', 'obelisk'],
  greece: ['village', 'olive', 'olive', 'cypress', 'domeHouse', 'templeSmall'],
  babylon: ['village', 'field', 'palmGrove', 'brickTower', 'houseBrick', 'field'],
};
const VILLAGE_HOUSES = {
  rome: ['houseTerracotta', 'houseTerracotta', 'villa'],
  egypt: ['houseMud'],
  greece: ['houseWhite', 'houseWhite', 'domeHouse'],
  babylon: ['houseBrick', 'houseBrick', 'brickTower'],
  neutral: ['cottage'],
};
const NEUTRAL_BASE = ['grove', 'grove', 'farm', 'rock', 'hamlet', 'grove', 'bush', 'farm'];
const NEUTRAL_FLAVOR = {
  rome: ['cypress', 'umbrellaPine', 'grove'],
  egypt: ['palm', 'dune', 'palmGrove'],
  greece: ['olive', 'cypress', 'olive'],
  babylon: ['palmGrove', 'field', 'reeds'],
};

/**
 * @param {object} gen     generateMap() (Raster, Grenzabstände)
 * @param {object} mapData state.map
 * @param {object} terrain createTerrain() (Höhe, Steilheit, Gipfel)
 */
export function createDecorations(gen, mapData, terrain) {
  const N = gen.resolution;
  const props = new PropLayer();
  const cellUV = (i) => (i + 0.5) / N * 2 - 1;
  const groundY = (u, v) => TILE_TOP + terrain.heightAt(u, v);

  // Freie Zellen je Gebiet sammeln (mind. 2 Zellen von der Grenze, kein Wasser)
  const cells = mapData.territories.map(() => []);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      if (gen.distance[i] < 2) continue;
      const u = cellUV(x);
      const v = cellUV(y);
      if (waterDepth(u, v) > -0.025) continue;
      cells[gen.ids[i]].push({ u, v });
    }
  }

  // --- Lesbarkeits-Regel: wo darf Deko stehen? --------------------------------------
  // Nie auf Gebietsnamen, nie nah an Grenzen, nie an Ankern (Helme, Forts, Zahlen),
  // nie in Hauptstädten (dort baut cities.js), nie im Wasser.
  const labels = mapLabels(mapData);
  const capitals = new Set(mapData.territories.filter((t) => t.capitalOf).map((t) => t.id));
  const borderCells = (u, v) => {
    const x = Math.min(N - 1, Math.max(0, Math.floor((u + 1) / 2 * N)));
    const y = Math.min(N - 1, Math.max(0, Math.floor((v + 1) / 2 * N)));
    return gen.distance[y * N + x];
  };
  const isFree = (u, v) => Math.abs(u) < 0.97 && Math.abs(v) < 0.97
    && borderCells(u, v) >= 2
    && !onLabel(labels, u, v, 0.03) // großzügig: schräger Blick, hohe Modelle verdecken sonst Schrift
    && waterDepth(u, v) < -0.02
    && !capitals.has(gen.locate(u, v))
    && mapData.territories.every((t) => Math.hypot(t.anchor.u - u, t.anchor.v - v) >= FREE_ANCHOR);

  /** Einzelnes Modell auf Geländehöhe (nur auf freien Flächen). Gebäude rechtwinklig gedreht. */
  const put = (type, u, v, rng, opts = {}) => {
    if (!isFree(u, v)) return;
    const p = uvToLocal(u, v);
    const isBuilding = /house|House|cottage|Temple|temple|villa|barn|Tower/.test(type);
    props.add(type, p.x, groundY(u, v) - 0.004, p.z, {
      ry: opts.ry ?? (isBuilding ? Math.round(rng() * 4) * (Math.PI / 2) + (rng() - 0.5) * 0.3 : rng() * Math.PI * 2),
      s: opts.s ?? 0.85 + rng() * 0.3,
      color: opts.color,
      territory: gen.locate(u, v), // für die Tönung in Besitzfarbe
    });
  };

  /** Gruppe von Modellen um einen Punkt (Baumgruppe, Weiler …). */
  const cluster = (types, u, v, rng, spread = 0.03, count = 3) => {
    for (let k = 0; k < count; k++) {
      const a = rng() * Math.PI * 2;
      const d = spread * (0.35 + rng() * 0.65);
      const pu = u + Math.cos(a) * d;
      const pv = v + Math.sin(a) * d;
      if (waterDepth(pu, pv) > -0.02) continue;
      put(types[Math.floor(rng() * types.length)], pu, pv, rng);
    }
  };

  /** Ein Deko-Element (einzeln oder Gruppe) an einer Stelle. */
  function placeItem(item, u, v, rng, civ) {
    const steep = terrain.slopeAt(u, v) > 0.3 || terrain.heightAt(u, v) > 0.13;
    if (steep) {
      // Hanglage: nur Natur
      put(rng() < 0.5 ? 'conifer' : 'rock', u, v, rng);
      return;
    }
    switch (item) {
      case 'grove': cluster(['roundTree', 'roundTree', 'conifer', 'bush'], u, v, rng, 0.03, 3 + Math.floor(rng() * 3)); break;
      case 'palmGrove': cluster(['palm', 'palm', 'bush'], u, v, rng, 0.028, 3 + Math.floor(rng() * 2)); break;
      case 'village': cluster(VILLAGE_HOUSES[civ] || VILLAGE_HOUSES.neutral, u, v, rng, 0.032, 3 + Math.floor(rng() * 2)); break;
      case 'hamlet': cluster(['cottage', 'cottage', 'roundTree'], u, v, rng, 0.022, 3); break;
      case 'farm':
        put('barn', u, v, rng);
        field(u + 0.03, v + 0.012, rng);
        put('cottage', u - 0.022, v + 0.02, rng);
        break;
      case 'field': field(u, v, rng); break;
      default: put(item, u, v, rng);
    }
  }

  /** Acker mit Saatreihen. */
  function field(u, v, rng) {
    put('plaza', u, v, rng, { ry: 0, s: 0.5, color: 0x9c8a62 });
    for (let r = 0; r < 5; r++) {
      put('cropRow', u, v - 0.022 + r * 0.011, rng, { ry: 0, s: 0.45, color: r % 2 ? 0xd8bc5c : 0x8fb04c });
    }
  }

  for (const t of mapData.territories) {
    if (t.capitalOf) continue; // Hauptstädte: cities.js
    const rng = mulberry32(900 + t.id * 7);
    const candidates = cells[t.id].filter((c) => Math.hypot(c.u - t.anchor.u, c.v - t.anchor.v) > FREE_ANCHOR);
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
    // Größere Gebiete bekommen mehr Details
    const D = CONFIG.view.decorDensity; // größeres Brett → mehr Deko je Gebiet
    const n = Math.max(2, Math.min(Math.round(7 * D), Math.round(t.area * (t.homeOf ? 190 : 200) * D)));
    for (let k = 0; k < n; k++) {
      const spot = pickSpot();
      if (!spot) break;
      let item;
      if (t.homeOf) {
        const set = CIV_SETS[t.homeOf];
        item = set[Math.floor(rng() * set.length)];
        placeItem(item, spot.u, spot.v, rng, t.homeOf);
      } else {
        const list = rng() < blend * 0.8 ? NEUTRAL_FLAVOR[civ] : NEUTRAL_BASE;
        item = list[Math.floor(rng() * list.length)];
        placeItem(item, spot.u, spot.v, rng, 'neutral');
      }
    }
  }

  // Berge: Felsformationen am Gipfel, Nadelwald an den Flanken
  const mrng = mulberry32(2718);
  for (const peak of terrain.peaks) {
    for (let k = 0; k < 7; k++) {
      const a = mrng() * Math.PI * 2;
      const d = peak.r * (0.15 + mrng() * 0.55);
      put(k < 3 ? 'rockBig' : 'rock', peak.u + Math.cos(a) * d, peak.v + Math.sin(a) * d, mrng, { s: 0.7 + mrng() * 0.6 });
    }
    for (let k = 0; k < 9; k++) {
      const a = mrng() * Math.PI * 2;
      const d = peak.r * (0.75 + mrng() * 0.55);
      const u = peak.u + Math.cos(a) * d;
      const v = peak.v + Math.sin(a) * d;
      if (waterDepth(u, v) > -0.02 || Math.abs(u) > 0.97 || Math.abs(v) > 0.97) continue;
      if (mapData.territories.some((t) => Math.hypot(t.anchor.u - u, t.anchor.v - v) < FREE_ANCHOR)) continue;
      put('conifer', u, v, mrng);
    }
  }

  // Zusätzliche kleine Busch-/Baumgruppen auf freien Flächen (ruhige Füllung)
  const frng = mulberry32(1618);
  for (const t of mapData.territories) {
    if (t.capitalOf) continue;
    const extra = Math.round(t.area * 70 * CONFIG.view.decorDensity);
    for (let k = 0; k < extra && cells[t.id].length; k++) {
      const c = cells[t.id][Math.floor(frng() * cells[t.id].length)];
      cluster(['bush', 'bush', 'roundTree', 'rock'], c.u, c.v, frng, 0.018, 2 + Math.floor(frng() * 2));
    }
  }

  // Uferdetails: Schilf und kleine Steine entlang der Flüsse
  const srng = mulberry32(4711);
  for (const river of RIVERS) {
    for (let k = 0.04; k < 1; k += 0.045) {
      const p = riverPoint(river, k);
      const nu = -Math.sin(p.angle);
      const nv = Math.cos(p.angle);
      const side = srng() < 0.5 ? -1 : 1;
      const off = river.width / 2 + 0.028;
      put(srng() < 0.65 ? 'reeds' : 'rock', p.u + nu * off * side, p.v + nv * off * side, srng, { s: 0.7 + srng() * 0.4 });
    }
    // Zwei Steinbrücken quer über den Fluss (nicht auf Namen)
    for (const k of [0.32, 0.66]) {
      const p = riverPoint(river, k);
      if (onLabel(labels, p.u, p.v, 0.03)) continue;
      const l = uvToLocal(p.u, p.v);
      props.add('bridge', l.x, TILE_TOP - 0.004, l.z, { ry: -(p.angle + Math.PI / 2), s: 1 });
    }
  }

  // Boote auf Flüssen und in der Bucht
  const brng = mulberry32(31337);
  for (const river of RIVERS) {
    for (const k of [0.15, 0.5, 0.82]) {
      const p = riverPoint(river, k);
      const l = uvToLocal(p.u, p.v);
      props.add('boat', l.x, TILE_TOP - 0.004, l.z, { ry: -p.angle + (brng() < 0.5 ? Math.PI : 0), s: 1 });
    }
  }
  for (const b of BAYS) {
    const l = uvToLocal(b.u + b.r * 0.55, b.v - b.r * 0.1);
    props.add('boat', l.x, TILE_TOP - 0.004, l.z, { ry: Math.PI / 2, s: 1.1 });
  }

  addCities(props, gen, mapData);
  const group = props.build();
  return { group, recolor: (owners, colors) => props.recolor(owners, colors) };
}
