/*
 * Hauptstädte als detaillierte Miniatur-Städte (rein optisch).
 *
 * Um das Wahrzeichen (monuments.js) im Zentrum entstehen:
 *   - 4 Häuserringe mit abgestuften Höhen (innen höher, außen niedriger), Eingänge nach außen,
 *   - 4 gepflasterte Hauptstraßen vom Zentrum zu den Stadttoren (Gassen bleiben frei),
 *   - typische Extras (Plätze, Tempel, Türme, Felsterrassen, Palmen, Pinien),
 *   - eine Stadtmauer mit runden Türmen und Toren (nur im Hauptstadt-Gebiet),
 *   - Ägypten: Hafenstege mit Booten am Nil.
 * Alles landet in derselben PropLayer wie die übrige Deko (InstancedMesh).
 * Gebäude und Mauern merken sich ihr Gebiet → Tönung in Besitzfarbe.
 */
import { mulberry32 } from '../game/rng.js';
import { waterDepth, RIVERS, riverPoint } from './water.js';
import { TILE_TOP, HALF, uvToLocal } from './layout3d.js';
import { mapLabels, onLabel } from './mapLabels.js';

const W = 1 / HALF; // eine 3D-Einheit in normierten Koordinaten

const STYLE = {
  rome: { houses: ['houseTerracotta', 'houseTerracotta', 'villa', 'houseTerracotta'], trees: ['umbrellaPine', 'cypress'],
    extras: ['domeTemple', 'columnRuin'] },
  egypt: { houses: ['houseMud', 'houseMud', 'houseMud'], trees: ['palm', 'palm'], extras: ['obelisk'] },
  greece: { houses: ['houseWhite', 'houseWhite', 'domeHouse'], trees: ['olive', 'cypress'],
    extras: ['templeSmall'], terraces: true },
  babylon: { houses: ['houseBrick', 'houseBrick', 'houseBrick', 'brickTower'], trees: ['palm', 'bush'],
    extras: ['brickTower'] },
};
const RINGS = [[0.33, 10], [0.43, 13], [0.53, 16], [0.63, 19]]; // Radius (3D-Einheiten), Anzahl
const STREET_HALF_WIDTH = 0.17;                                  // halbe Straßenbreite (Winkel, rad)

/**
 * @param {PropLayer} props  gemeinsame Deko-Ebene
 * @param {object} gen       generateMap() (locate)
 * @param {object} mapData   state.map
 */
export function addCities(props, gen, mapData) {
  const labels = mapLabels(mapData); // Stadtnamen bleiben frei lesbar
  for (const cap of mapData.territories.filter((t) => t.capitalOf)) {
    const civ = cap.capitalOf;
    const style = STYLE[civ];
    const rng = mulberry32(4100 + cap.cls * 17);
    const inside = (u, v, margin = 0.025) => Math.abs(u) < 0.96 && Math.abs(v) < 0.96 // nie über den Kartenrand
      && gen.locate(u, v) === cap.id
      && gen.locate(u + margin, v) === cap.id && gen.locate(u - margin, v) === cap.id
      && gen.locate(u, v + margin) === cap.id && gen.locate(u, v - margin) === cap.id
      && waterDepth(u, v) < -0.012
      && !onLabel(labels, u, v, 0.008);
    const placed = [];
    const free = (u, v, gap) => placed.every((p) => Math.hypot(p.u - u, p.v - v) >= gap);
    const put = (type, u, v, opts = {}) => {
      const p = uvToLocal(u, v);
      props.add(type, p.x, TILE_TOP + (opts.lift || 0), p.z, { ...opts, territory: cap.id });
      placed.push({ u, v });
    };

    const cu = cap.anchor.u;
    const cv = cap.anchor.v;
    // Hauptstraßen: 4 Richtungen, leicht zufällig gedreht
    const streetBase = rng() * Math.PI / 2;
    const streets = [0, 1, 2, 3].map((k) => streetBase + (k * Math.PI) / 2);
    const onStreet = (a) => streets.some((s) => Math.abs(Math.atan2(Math.sin(a - s), Math.cos(a - s))) < STREET_HALF_WIDTH);

    // --- Pflaster der Hauptstraßen --------------------------------------------------
    for (const s of streets) {
      for (let r = 0.27; r <= 0.72; r += 0.075) {
        const u = cu + Math.cos(s) * r * W;
        const v = cv + Math.sin(s) * r * W;
        if (!inside(u, v, 0.005)) continue;
        const p = uvToLocal(u, v);
        props.add('plaza', p.x, TILE_TOP - 0.003, p.z, { ry: -s, s: 0.27, color: 0xb9ab92 });
      }
    }

    // --- Häuserringe mit abgestuften Höhen ------------------------------------------
    RINGS.forEach(([radius, count], ri) => {
      const offset = rng() * Math.PI * 2;
      for (let k = 0; k < count; k++) {
        const a = offset + (k / count) * Math.PI * 2 + (rng() - 0.5) * 0.2;
        if (onStreet(a)) continue; // Straßen bleiben frei
        const r = (radius + (rng() - 0.5) * 0.04) * W;
        const u = cu + Math.cos(a) * r;
        const v = cv + Math.sin(a) * r;
        if (!inside(u, v) || !free(u, v, 0.092 * W)) continue;
        const ry = Math.atan2(Math.cos(a), Math.sin(a)); // Eingang zeigt nach außen
        const roll = rng();
        let type;
        if (roll < 0.12) type = style.trees[Math.floor(rng() * style.trees.length)];
        else if (roll < 0.18 && ri > 0) type = style.extras[Math.floor(rng() * style.extras.length)];
        else type = style.houses[Math.floor(rng() * style.houses.length)];
        const s = 0.85 + rng() * 0.25;
        // innen höhere Häuser (mehrstöckig), außen niedriger → abgestufte Silhouette
        const sy = /house|villa/.test(type) ? s * (1.55 - ri * 0.18 + rng() * 0.2) : s;
        if (style.terraces && ri > 0 && rng() < 0.55) {
          // Griechenland: Häuser auf Felsterrassen
          const p = uvToLocal(u, v);
          props.add('plaza', p.x, TILE_TOP, p.z, { ry, s: 0.5, sy: 4.5, color: 0xd9d0bf });
          put(type, u, v, { ry, s, sy, lift: 0.04 });
        } else {
          put(type, u, v, { ry, s, sy });
        }
      }
    });

    // --- Stadtmauer mit Türmen und Toren --------------------------------------------
    const wallR = 0.74 * W;
    const segs = 32;
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const u = cu + Math.cos(a) * wallR;
      const v = cv + Math.sin(a) * wallR;
      if (!inside(u, v, 0.012)) continue;
      const p = uvToLocal(u, v);
      const gate = onStreet(a);
      const nextGate = onStreet(a + (Math.PI * 2) / segs) || onStreet(a - (Math.PI * 2) / segs);
      if (gate) continue;                                   // Tor-Öffnung
      if (nextGate || k % 5 === 0) props.add('wallTower', p.x, TILE_TOP, p.z, { s: nextGate ? 1.2 : 1, territory: cap.id });
      else props.add('wallSegment', p.x, TILE_TOP, p.z, { ry: -a + Math.PI / 2, s: 1.45, territory: cap.id });
    }

    // --- Ägypten: Hafen am Nil --------------------------------------------------------
    if (civ === 'egypt') {
      const nile = RIVERS.find((r) => r.name === 'Nil');
      for (let k = 0; k <= 20; k++) {
        const rp = riverPoint(nile, k / 20);
        const d = Math.hypot(rp.u - cu, rp.v - cv);
        if (d > 0.8 * W || k % 3) continue;
        const p = uvToLocal(rp.u - 0.035, rp.v);
        props.add('dock', p.x, TILE_TOP, p.z, { ry: 0, s: 0.9, territory: cap.id });
        const b = uvToLocal(rp.u + 0.005, rp.v + 0.03);
        props.add('boat', b.x, TILE_TOP - 0.004, b.z, { ry: -rp.angle, s: 1 });
      }
    }
  }
}
