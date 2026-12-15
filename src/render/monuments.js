/*
 * Hauptstadt-Monumente der 4 Zivilisationen + wehende Flaggen.
 *
 * Jedes Monument ist eine einzige verschmolzene Geometrie (1 Zeichenaufruf).
 * Maße in Feld-Einheiten, Mittelpunkt = Feldmitte, Unterkante = Feldoberfläche.
 *   Rom:          Amphitheater-Rundbau mit Bögen (teilweise abgebrochener Rand)
 *   Ägypten:      große + kleine Pyramide mit goldener Spitze, Obelisk
 *   Griechenland: Akropolis – Tempel mit Säulen auf Terrassen-Anhöhe, blaue Akzente
 *   Babylon:      Hängende Gärten – gestufte Ziegel-Terrassen mit Grün, Blau & Gold
 */
import * as THREE from 'three';
import {
  part, mergeParts, box, cyl, hemisphere, ico, cone, pyramid, gableRoof, vertexColorMaterial,
} from './geometryUtils.js';
import { CIV_COLORS, MAT } from './palette.js';
import { TILE_TOP, uvToLocal } from './layout3d.js';
import { CIVILIZATIONS } from '../game/civilizations.js';

// ---- Rom: Amphitheater ------------------------------------------------------

function buildRome() {
  const parts = [];
  const SEG = 28;
  const R = 0.34;           // Außenradius
  const H = 0.3;            // volle Wandhöhe
  const segW = (2 * Math.PI * R) / SEG + 0.004;

  // Sockel & Arena-Boden
  parts.push(part(cyl(R + 0.05, R + 0.06, 0.03, 32), 0xb9ab95, { y: 0.015 }));
  parts.push(part(cyl(0.15, 0.15, 0.02, 24), 0xe2c99a, { y: 0.035 }));

  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    // Abgebrochener Rand auf einer Seite (hinten links) – typischer Ruinen-Look
    const broken = Math.cos(a - 2.4);
    const h = broken > 0.55 ? H * (0.62 + 0.1 * Math.sin(i * 2.7)) : H;
    const ry = -a + Math.PI / 2;
    const px = Math.cos(a);
    const pz = Math.sin(a);

    // Außenwand
    parts.push(part(box(segW, h, 0.05), MAT.travertine, { x: px * R, y: 0.03 + h / 2, z: pz * R, ry }));
    // Bogenöffnungen (dunkel) in 3 Etagen
    for (let lvl = 0; lvl < 3; lvl++) {
      const y = 0.03 + 0.05 + lvl * 0.085;
      if (y + 0.03 > h) break;
      parts.push(part(box(segW * 0.5, 0.05, 0.01), lvl === 0 ? 0x4a3a30 : 0x6a5646, {
        x: px * (R + 0.026), y, z: pz * (R + 0.026), ry,
      }));
      parts.push(part(box(segW * 1.02, 0.008, 0.06), 0xd2c09f, { x: px * R, y: y + 0.037, z: pz * R, ry }));
    }
    // Sitzreihen innen (3 Stufen)
    [[0.29, 0.21], [0.245, 0.14], [0.2, 0.08]].forEach(([r, th], k) => {
      parts.push(part(box((2 * Math.PI * r) / SEG + 0.004, th, 0.05), k % 2 ? 0xcdbb9b : 0xd9c8a8, {
        x: px * r, y: 0.03 + th / 2, z: pz * r, ry,
      }));
    });
  }
  return { geometry: mergeParts(parts), topY: H + 0.03, flag: { x: 0.22, z: 0.26, base: H + 0.03 } };
}

// ---- Ägypten: Pyramiden -----------------------------------------------------

function buildEgypt() {
  const parts = [
    part(box(0.86, 0.02, 0.86), 0xe2c690, { y: 0.01 }),
    part(pyramid(0.6, 0.46), MAT.sandstone, { y: 0.02, x: -0.06, z: -0.06 }),
    part(pyramid(0.12, 0.092), MAT.gold, { y: 0.02 + 0.46 - 0.092, x: -0.06, z: -0.06 }),
    part(pyramid(0.26, 0.2), 0xd8b97f, { y: 0.02, x: 0.25, z: 0.27 }),
    part(pyramid(0.055, 0.042), MAT.gold, { y: 0.02 + 0.2 - 0.042, x: 0.25, z: 0.27 }),
    // Obelisk
    part(box(0.06, 0.02, 0.06), MAT.sandstone, { y: 0.03, x: 0.32, z: -0.2 }),
    part(cyl(0.014, 0.022, 0.2, 4), 0xd9bb83, { y: 0.14, x: 0.32, z: -0.2, ry: Math.PI / 4 }),
    part(pyramid(0.028, 0.03), MAT.gold, { y: 0.24, x: 0.32, z: -0.2 }),
  ];
  // Prozessionsweg mit kleinen Sphinx-artigen Blöcken
  for (let i = 0; i < 3; i++) {
    parts.push(part(box(0.05, 0.035, 0.03), 0xcfae74, { y: 0.037, x: -0.32 + i * 0.09, z: 0.33 }));
    parts.push(part(box(0.022, 0.025, 0.022), 0xcfae74, { y: 0.06, x: -0.30 + i * 0.09, z: 0.33 }));
  }
  return { geometry: mergeParts(parts), topY: 0.5, flag: { x: 0.3, z: 0.02, base: 0.02 } };
}

// ---- Griechenland: Akropolis --------------------------------------------------

function buildGreece() {
  const parts = [];
  // Terrassen-Anhöhe (Felsen + Stützmauern)
  const terraces = [[0.9, 0.1, 0xc9bda5], [0.74, 0.1, 0xd6cbb4], [0.6, 0.08, 0xe2d8c3]];
  let y = 0;
  for (const [w, h, col] of terraces) {
    parts.push(part(box(w, h, w), col, { y: y + h / 2 }));
    y += h;
  }
  // Treppe vorne
  for (let i = 0; i < 5; i++) {
    parts.push(part(box(0.12, 0.056 * (i + 1), 0.04), 0xe8e0cf, { y: (0.056 * (i + 1)) / 2, z: 0.45 - i * 0.04 }));
  }
  // Tempel (Säulenhalle)
  const base = y;
  const W = 0.44;
  const D = 0.28;
  parts.push(part(box(W + 0.04, 0.02, D + 0.04), MAT.marble, { y: base + 0.01 }));
  parts.push(part(box(W, 0.02, D), 0xf8f4ec, { y: base + 0.03 }));
  const colH = 0.15;
  const cy = base + 0.04 + colH / 2;
  const colsX = 7;
  for (let i = 0; i < colsX; i++) {
    const x = -W / 2 + 0.025 + (i * (W - 0.05)) / (colsX - 1);
    parts.push(part(cyl(0.013, 0.015, colH, 8), MAT.marble, { x, y: cy, z: D / 2 - 0.025 }));
    parts.push(part(cyl(0.013, 0.015, colH, 8), MAT.marble, { x, y: cy, z: -D / 2 + 0.025 }));
  }
  for (const z of [-0.06, 0.04]) {
    parts.push(part(cyl(0.013, 0.015, colH, 8), MAT.marble, { x: -W / 2 + 0.025, y: cy, z }));
    parts.push(part(cyl(0.013, 0.015, colH, 8), MAT.marble, { x: W / 2 - 0.025, y: cy, z }));
  }
  // Innenraum (Cella), Gebälk mit blauem Fries, Giebeldach
  parts.push(part(box(W - 0.14, colH * 0.9, D - 0.12), 0xe9e2d2, { y: base + 0.04 + colH * 0.45 }));
  const top = base + 0.04 + colH;
  parts.push(part(box(W + 0.01, 0.025, D + 0.01), MAT.marble, { y: top + 0.0125 }));
  parts.push(part(box(W + 0.012, 0.018, D + 0.012), MAT.aegeanBlue, { y: top + 0.034 }));
  parts.push(part(gableRoof(D + 0.03, 0.06, W + 0.03), 0xf1ebdd, { y: top + 0.043, ry: Math.PI / 2 }));
  // Kleiner Kuppelbau seitlich auf der Terrasse
  parts.push(part(cyl(0.05, 0.05, 0.06, 14), MAT.marble, { x: -0.3, y: 0.2 + 0.03, z: 0.27 }));
  parts.push(part(hemisphere(0.05), 0x3a6fc0, { x: -0.3, y: 0.26, z: 0.27 }));
  // Zypressen auf der unteren Terrasse
  for (const [x, z] of [[0.36, 0.36], [0.36, -0.36], [-0.36, -0.36]]) {
    parts.push(part(cone(0.03, 0.2, 7), MAT.leafDark, { x, y: 0.1 + 0.1, z }));
  }
  return { geometry: mergeParts(parts), topY: top + 0.1, flag: { x: 0.25, z: -0.2, base } };
}

// ---- Babylon: Hängende Gärten ---------------------------------------------------

function buildBabylon() {
  const parts = [];
  const levels = [0.86, 0.66, 0.48, 0.3];
  const LH = 0.12;
  let y = 0;
  levels.forEach((w, li) => {
    const h = li === levels.length - 1 ? 0.1 : LH;
    parts.push(part(box(w, h, w), li % 2 ? 0xbf8550 : MAT.mudbrick, { y: y + h / 2 }));
    parts.push(part(box(w + 0.006, 0.022, w + 0.006), MAT.lapis, { y: y + h - 0.025 }));     // blaues Glasurband
    parts.push(part(box(w + 0.008, 0.008, w + 0.008), MAT.gold, { y: y + h - 0.01 }));       // Goldkante
    if (li < levels.length - 1) {
      // Grüne Gartenfläche auf der Stufe
      parts.push(part(box(w - 0.03, 0.02, w - 0.03), 0x5f9a3c, { y: y + h + 0.01 }));
      // Herabhängende Pflanzen an allen vier Seiten
      for (let side = 0; side < 4; side++) {
        for (let k = 0; k < 4; k++) {
          const u = -w / 2 + 0.08 + (k * (w - 0.16)) / 3;
          const off = w / 2 + 0.004;
          const vineH = 0.05 + ((k + side + li) % 3) * 0.02;
          const pos = side === 0 ? { x: u, z: off } : side === 1 ? { x: off, z: u }
            : side === 2 ? { x: u, z: -off } : { x: -off, z: u };
          parts.push(part(box(side % 2 ? 0.012 : 0.05, vineH, side % 2 ? 0.05 : 0.012), 0x467f2f, {
            x: pos.x, y: y + h - vineH / 2 + 0.01, z: pos.z,
          }));
        }
        // Büsche auf der Terrasse
        const b = w / 2 - 0.05;
        const corner = [[b, b], [b, -b], [-b, b], [-b, -b]][side];
        parts.push(part(ico(0.04), 0x4f8a35, { x: corner[0], y: y + h + 0.045, z: corner[1] }));
      }
    }
    y += h;
  });
  // Treppe vorne
  for (let i = 0; i < 4; i++) {
    parts.push(part(box(0.1, 0.02, 0.06), 0xd9a46a, { y: i * LH + LH - 0.01, z: levels[i] / 2 - 0.02 }));
  }
  // Goldener Pavillon oben
  parts.push(part(box(0.14, 0.08, 0.14), 0xe7cf8a, { y: y + 0.04 }));
  parts.push(part(box(0.15, 0.015, 0.15), MAT.lapis, { y: y + 0.08 }));
  parts.push(part(cone(0.09, 0.08, 4), MAT.gold, { y: y + 0.125, ry: Math.PI / 4 }));
  return { geometry: mergeParts(parts), topY: y + 0.17, flag: { x: -0.2, z: -0.2, base: y - 0.1 } };
}

const BUILDERS = { rome: buildRome, egypt: buildEgypt, greece: buildGreece, babylon: buildBabylon };

/** Wahrzeichen im Stadtzentrum, etwas kleiner, damit die Stadt drumherum Platz hat. */
const MONUMENT_SCALE = 0.68;

// ---- Flagge ------------------------------------------------------------------

const FLAG_W = 0.2;
const FLAG_H = 0.12;
const POLE_H = 0.32;

function createFlag(color) {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006, 0.008, POLE_H, 6),
    new THREE.MeshStandardMaterial({ color: 0x5b4632, roughness: 0.6 }),
  );
  pole.position.y = POLE_H / 2;
  pole.castShadow = true;
  group.add(pole);

  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6),
    new THREE.MeshStandardMaterial({ color: MAT.gold, roughness: 0.4, metalness: 0.4 }));
  knob.position.y = POLE_H + 0.008;
  group.add(knob);

  const geo = new THREE.PlaneGeometry(FLAG_W, FLAG_H, 10, 2);
  geo.translate(FLAG_W / 2, 0, 0); // Kante an der Stange
  const cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color, roughness: 0.8, side: THREE.DoubleSide,
  }));
  cloth.position.set(0.006, POLE_H - FLAG_H / 2 - 0.01, 0);
  cloth.castShadow = true;
  group.add(cloth);

  const base = geo.attributes.position.array.slice();
  /** Stoff wehen lassen: Welle wächst mit dem Abstand zur Stange. */
  function update(t, phase) {
    const pos = geo.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3) {
      const x = base[i];
      pos[i + 2] = Math.sin(t * 4 + x * 30 + phase) * 0.018 * (x / FLAG_W);
      pos[i + 1] = base[i + 1] - (x / FLAG_W) * 0.01;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return { group, update };
}

/**
 * Baut alle Monumente (am Anker jedes Hauptstadt-Gebiets).
 * @param {{territories:Array}} mapData state.map
 * @returns {{ group: THREE.Group, capitalTop: Map<number, number>, update: (t:number)=>void }}
 *   capitalTop: Gebiets-id → Höhe der Monument-Spitze (für den Helm darüber)
 */
export function createMonuments(mapData) {
  const group = new THREE.Group();
  group.name = 'monuments';
  const flags = [];
  const capitalTop = new Map();

  CIVILIZATIONS.forEach((civ, i) => {
    const capital = mapData.territories.find((t) => t.capitalOf === civ.id);
    const c = uvToLocal(capital.anchor.u, capital.anchor.v);
    const m = BUILDERS[civ.id]();

    const mesh = new THREE.Mesh(m.geometry, vertexColorMaterial);
    mesh.name = 'monument:' + civ.id;
    mesh.position.set(c.x, TILE_TOP, c.z);
    mesh.scale.setScalar(MONUMENT_SCALE);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const flag = createFlag(CIV_COLORS[civ.id]);
    flag.group.position.set(c.x + m.flag.x * MONUMENT_SCALE, TILE_TOP + m.flag.base * MONUMENT_SCALE, c.z + m.flag.z * MONUMENT_SCALE);
    flag.group.scale.setScalar(0.85);
    group.add(flag.group);
    flags.push({ flag, phase: i * 1.7 });

    capitalTop.set(capital.id, TILE_TOP + m.topY * MONUMENT_SCALE);
  });

  function update(t) {
    for (const { flag, phase } of flags) flag.update(t, phase);
  }

  return { group, capitalTop, update };
}
