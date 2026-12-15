/*
 * Hauptstädte als kleine Miniatur-Städte (rein optisch).
 *
 * Um das Wahrzeichen (monuments.js) im Zentrum entstehen:
 *   - Häuserringe im Stil der Zivilisation, Eingänge nach außen,
 *   - typische Extras (Plätze, Tempel, Türme, Terrassen, Palmen, Pinien),
 *   - eine Stadtmauer mit runden Türmen (nur innerhalb des Hauptstadt-Gebiets),
 *   - Ägypten: Hafenstege am Nil.
 * Alles landet in derselben PropLayer wie die übrige Deko (InstancedMesh).
 */
import { mulberry32 } from '../game/rng.js';
import { waterDepth, RIVERS, riverPoint } from './water.js';
import { TILE_TOP, HALF, uvToLocal } from './layout3d.js';

const W = 1 / HALF; // eine 3D-Einheit in normierten Koordinaten

const STYLE = {
  rome: { houses: ['houseTerracotta', 'houseTerracotta', 'villa'], trees: ['umbrellaPine', 'cypress'],
    extras: ['domeTemple', 'columnRuin', 'plaza'] },
  egypt: { houses: ['houseMud', 'houseMud', 'houseMud'], trees: ['palm', 'palm'],
    extras: ['obelisk', 'obelisk'] },
  greece: { houses: ['houseWhite', 'houseWhite', 'domeHouse'], trees: ['olive', 'cypress'],
    extras: ['templeSmall'], terraces: true },
  babylon: { houses: ['houseBrick', 'houseBrick', 'brickTower'], trees: ['palm', 'bush'],
    extras: ['brickTower', 'brickTower'] },
};

/**
 * @param {PropLayer} props  gemeinsame Deko-Ebene
 * @param {object} gen       generateMap() (locate)
 * @param {object} mapData   state.map
 */
export function addCities(props, gen, mapData) {
  for (const cap of mapData.territories.filter((t) => t.capitalOf)) {
    const civ = cap.capitalOf;
    const style = STYLE[civ];
    const rng = mulberry32(4100 + cap.cls * 17);
    const inside = (u, v, margin = 0.025) => gen.locate(u, v) === cap.id
      && gen.locate(u + margin, v) === cap.id && gen.locate(u - margin, v) === cap.id
      && gen.locate(u, v + margin) === cap.id && gen.locate(u, v - margin) === cap.id
      && waterDepth(u, v) < -0.012;
    const placed = [];
    const free = (u, v, gap) => placed.every((p) => Math.hypot(p.u - u, p.v - v) >= gap);
    const put = (type, u, v, opts = {}) => {
      const p = uvToLocal(u, v);
      props.add(type, p.x, TILE_TOP + (opts.lift || 0), p.z, opts);
      placed.push({ u, v });
    };

    const cu = cap.anchor.u;
    const cv = cap.anchor.v;

    // --- Häuserringe (Radius in 3D-Einheiten) -------------------------------------
    const rings = [[0.34, 9], [0.46, 13], [0.58, 16]];
    rings.forEach(([radius, count], ri) => {
      const offset = rng() * Math.PI * 2;
      for (let k = 0; k < count; k++) {
        const a = offset + (k / count) * Math.PI * 2 + (rng() - 0.5) * 0.25;
        const r = (radius + (rng() - 0.5) * 0.05) * W;
        const u = cu + Math.cos(a) * r;
        const v = cv + Math.sin(a) * r;
        if (!inside(u, v) || !free(u, v, 0.1 * W)) continue;
        const ry = Math.atan2(Math.cos(a), Math.sin(a)); // Eingang zeigt nach außen
        const roll = rng();
        let type;
        if (roll < 0.14) type = style.trees[Math.floor(rng() * style.trees.length)];
        else if (roll < 0.2 && ri > 0) type = style.extras[Math.floor(rng() * style.extras.length)];
        else type = style.houses[Math.floor(rng() * style.houses.length)];
        const s = 0.85 + rng() * 0.3;
        if (style.terraces && ri > 0 && rng() < 0.5) {
          // Griechenland: Häuser auf Felsterrassen
          put('plaza', u, v, { ry, s: 0.5, sy: 4.5, color: 0xd9d0bf });
          placed.pop();
          put(type, u, v, { ry, s, lift: 0.04 });
        } else {
          put(type, u, v, { ry, s });
        }
      }
    });

    // --- Stadtmauer mit Türmen ----------------------------------------------------
    const wallR = 0.7 * W;
    const segs = 30;
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const u = cu + Math.cos(a) * wallR;
      const v = cv + Math.sin(a) * wallR;
      if (!inside(u, v, 0.012)) continue;
      const p = uvToLocal(u, v);
      if (k % 5 === 0) props.add('wallTower', p.x, TILE_TOP, p.z, {});
      else props.add('wallSegment', p.x, TILE_TOP, p.z, { ry: -a + Math.PI / 2, s: 1.45 });
    }

    // --- Ägypten: Hafen am Nil ------------------------------------------------------
    if (civ === 'egypt') {
      const nile = RIVERS.find((r) => r.name === 'Nil');
      for (let k = 0; k <= 20; k++) {
        const rp = riverPoint(nile, k / 20);
        const d = Math.hypot(rp.u - cu, rp.v - cv);
        if (d > 0.75 * W || k % 4) continue;
        // Steg vom Westufer ins Wasser, Boot daneben
        const bank = { u: rp.u - 0.035, v: rp.v };
        const p = uvToLocal(bank.u, bank.v);
        props.add('dock', p.x, TILE_TOP, p.z, { ry: 0, s: 0.9 });
        const b = uvToLocal(rp.u + 0.005, rp.v + 0.03);
        props.add('boat', b.x, TILE_TOP - 0.004, b.z, { ry: -rp.angle, s: 1 });
      }
    }
  }
}
