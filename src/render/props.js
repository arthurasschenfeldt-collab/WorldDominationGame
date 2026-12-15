/*
 * Kleine, wiederkehrende Modelle (Häuser, Bäume, Felsen, Boote, Fort …).
 *
 * Jeder Typ wird einmal als verschmolzene Geometrie gebaut und dann über
 * PropLayer als InstancedMesh beliebig oft platziert (1 Zeichenaufruf pro Typ).
 * Maße in Brett-Einheiten: ein Feld ist 1 × 1, Unterkante jedes Modells bei y = 0.
 */
import * as THREE from 'three';
import {
  part, mergeParts, box, cyl, sphere, hemisphere, ico, cone, pyramid, gableRoof, triangle,
  vertexColorMaterial,
} from './geometryUtils.js';
import { MAT } from './palette.js';

// ---- Bäume ---------------------------------------------------------------

function cypress() {
  return mergeParts([
    part(cyl(0.012, 0.014, 0.05, 6), MAT.trunk, { y: 0.025 }),
    part(cone(0.042, 0.26, 7), MAT.leafDark, { y: 0.05 + 0.13 }),
  ]);
}

function umbrellaPine() {
  return mergeParts([
    part(cyl(0.011, 0.015, 0.2, 6), MAT.trunk, { y: 0.1, rz: 0.08 }),
    part(sphere(0.11, 9, 6), 0x4f6f34, { y: 0.23, sy: 0.42, x: 0.015 }),
    part(sphere(0.07, 8, 5), 0x5b7d3b, { y: 0.27, sy: 0.4, x: -0.03, z: 0.02 }),
  ]);
}

function palm() {
  const parts = [
    part(cyl(0.011, 0.014, 0.09, 6), 0x8b6a45, { y: 0.045 }),
    part(cyl(0.010, 0.011, 0.09, 6), 0x8b6a45, { y: 0.13, x: 0.01, rz: -0.12 }),
    part(cyl(0.009, 0.010, 0.08, 6), 0x8b6a45, { y: 0.21, x: 0.025, rz: -0.2 }),
  ];
  const topX = 0.035;
  const topY = 0.25;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    parts.push(part(box(0.15, 0.006, 0.035), i % 2 ? 0x5f8a3a : 0x6f9a42, {
      x: topX + Math.cos(a) * 0.06, y: topY - 0.02, z: Math.sin(a) * 0.06,
      ry: -a, rz: -0.45,
    }));
  }
  return mergeParts(parts);
}

function olive() {
  return mergeParts([
    part(cyl(0.012, 0.018, 0.06, 6), 0x7a6a55, { y: 0.03 }),
    part(ico(0.07), MAT.olive, { y: 0.1, sy: 0.75 }),
    part(ico(0.045), 0x9aa872, { y: 0.12, x: 0.04, sy: 0.75 }),
  ]);
}

function roundTree() {
  return mergeParts([
    part(cyl(0.012, 0.016, 0.07, 6), MAT.trunk, { y: 0.035 }),
    part(ico(0.08), MAT.leaf, { y: 0.13 }),
  ]);
}

function bush() {
  return mergeParts([
    part(ico(0.05), 0x678f43, { y: 0.03, sy: 0.7 }),
    part(ico(0.035), 0x7aa04e, { y: 0.03, x: 0.045, sy: 0.7 }),
  ]);
}

function rock() {
  return mergeParts([
    part(new THREE.DodecahedronGeometry(0.05, 0), MAT.stone, { y: 0.02, sy: 0.7 }),
    part(new THREE.DodecahedronGeometry(0.03, 0), 0x968c7f, { y: 0.015, x: 0.05, z: 0.02 }),
  ]);
}

function dune() {
  return mergeParts([part(sphere(0.2, 12, 6), 0xe4c78f, { sy: 0.16, sz: 0.65 })]);
}

// ---- Gebäude -------------------------------------------------------------

function houseTerracotta() {
  return mergeParts([
    part(box(0.16, 0.12, 0.13), MAT.travertine, { y: 0.06 }),
    part(gableRoof(0.18, 0.07, 0.15), MAT.terracotta, { y: 0.12 }),
    part(box(0.035, 0.06, 0.004), MAT.dark, { y: 0.03, z: 0.066 }),
    part(box(0.03, 0.03, 0.004), 0x5a4a3a, { y: 0.085, x: 0.045, z: 0.066 }),
  ]);
}

function houseMud() {
  return mergeParts([
    part(box(0.15, 0.1, 0.15), 0xdcbf8c, { y: 0.05 }),
    part(box(0.158, 0.016, 0.158), 0xc9a874, { y: 0.105 }),
    part(box(0.06, 0.05, 0.06), 0xd6b880, { y: 0.135, x: 0.03, z: -0.03 }),
    part(box(0.035, 0.055, 0.004), MAT.dark, { y: 0.028, z: 0.076 }),
  ]);
}

function houseWhite() {
  return mergeParts([
    part(box(0.14, 0.13, 0.12), MAT.marble, { y: 0.065 }),
    part(box(0.146, 0.012, 0.126), 0xe6dfcf, { y: 0.136 }),
    part(box(0.035, 0.06, 0.004), MAT.aegeanBlue, { y: 0.03, z: 0.061 }),
    part(box(0.026, 0.026, 0.004), MAT.aegeanBlue, { y: 0.095, x: 0.04, z: 0.061 }),
    part(box(0.004, 0.026, 0.026), MAT.aegeanBlue, { y: 0.095, x: 0.071 }),
  ]);
}

function domeHouse() {
  return mergeParts([
    part(box(0.14, 0.11, 0.14), MAT.marble, { y: 0.055 }),
    part(cyl(0.05, 0.05, 0.03, 12), MAT.marble, { y: 0.125 }),
    part(hemisphere(0.055), 0x3a6fc0, { y: 0.14 }),
    part(box(0.035, 0.055, 0.004), MAT.aegeanBlue, { y: 0.028, z: 0.071 }),
  ]);
}

function houseBrick() {
  return mergeParts([
    part(box(0.16, 0.12, 0.14), MAT.mudbrick, { y: 0.06 }),
    part(box(0.164, 0.018, 0.144), MAT.lapis, { y: 0.1 }),
    part(box(0.166, 0.01, 0.146), MAT.gold, { y: 0.114 }),
    part(box(0.07, 0.05, 0.07), 0xb87e46, { y: 0.145, x: -0.03 }),
    part(box(0.035, 0.055, 0.004), MAT.dark, { y: 0.028, z: 0.071 }),
  ]);
}

function cottage() {
  return mergeParts([
    part(box(0.13, 0.09, 0.11), 0xe9dcc2, { y: 0.045 }),
    part(gableRoof(0.15, 0.06, 0.13), 0x8b5a3c, { y: 0.09 }),
    part(box(0.03, 0.05, 0.004), MAT.dark, { y: 0.025, z: 0.056 }),
  ]);
}

/** Rundtempel mit Kuppel und Säulenvorhalle (römisches Kuppel-Motiv). */
function domeTemple() {
  const parts = [
    part(cyl(0.13, 0.13, 0.12, 16), MAT.travertine, { y: 0.06 }),
    part(hemisphere(0.13, 16, 8), 0x9a9a95, { y: 0.12 }),
    part(cyl(0.025, 0.025, 0.012, 10), 0x7f7f7a, { y: 0.245 }),
    part(box(0.2, 0.02, 0.09), MAT.travertine, { y: 0.01, z: 0.15 }),
    part(box(0.2, 0.02, 0.09), MAT.travertine, { y: 0.135, z: 0.15 }),
    part(gableRoof(0.21, 0.05, 0.09), MAT.terracotta, { y: 0.145, z: 0.15 }),
  ];
  for (let i = 0; i < 4; i++) {
    parts.push(part(cyl(0.011, 0.011, 0.11, 8), MAT.marble, { y: 0.075, x: -0.08 + i * 0.0533, z: 0.18 }));
  }
  return mergeParts(parts);
}

function columnRuin() {
  return mergeParts([
    part(box(0.05, 0.015, 0.05), MAT.travertine, { y: 0.0075 }),
    part(cyl(0.016, 0.016, 0.16, 8), MAT.marble, { y: 0.095 }),
    part(box(0.045, 0.015, 0.045), MAT.travertine, { y: 0.18 }),
  ]);
}

function obelisk() {
  return mergeParts([
    part(box(0.06, 0.02, 0.06), MAT.sandstone, { y: 0.01 }),
    part(cyl(0.016, 0.024, 0.2, 4), 0xd9bb83, { y: 0.12, ry: Math.PI / 4 }),
    part(pyramid(0.03, 0.03), MAT.gold, { y: 0.22 }),
  ]);
}

function plaza() {
  return mergeParts([
    part(box(0.42, 0.012, 0.42), 0xa99d8b, { y: 0.006 }),
    part(box(0.3, 0.014, 0.3), 0xbab09e, { y: 0.007 }),
  ]);
}

function cropRow() {
  return mergeParts([part(box(0.38, 0.022, 0.04), 0xffffff, { y: 0.011 })]);
}

// ---- Wasser & Boote ------------------------------------------------------

function boat() {
  return mergeParts([
    part(box(0.15, 0.03, 0.05), MAT.wood, { y: 0.015 }),
    part(cyl(0.025, 0.025, 0.05, 3), MAT.wood, { y: 0.015, x: 0.085, rx: Math.PI / 2, rz: Math.PI / 2, sy: 1 }),
    part(box(0.05, 0.03, 0.035), MAT.woodDark, { y: 0.045, x: -0.035 }),
    part(cyl(0.004, 0.004, 0.14, 4), MAT.woodDark, { y: 0.1, x: 0.02 }),
    part(triangle(0.07, 0.11), MAT.cloth, { y: 0.04, x: 0.024 }),
  ]);
}

function reeds() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    parts.push(part(cyl(0.003, 0.004, 0.07, 4), 0x7d8f45, { y: 0.035, x: (i - 2) * 0.012, z: (i % 2) * 0.01, rz: (i - 2) * 0.12 }));
  }
  return mergeParts(parts);
}

// ---- Fort (Bastion mit Turm) ----------------------------------------------

/*
 * Achteckige Bastion mit Zinnenkranz und hohem Mittelturm.
 * Auf der Turmplattform (Höhe FORT_TOP) steht der Schütze (siehe helmets.js).
 */
export const FORT_TOP = 0.5;

function fort() {
  const stone = 0xb7ab97;
  const stoneDark = 0x998d7b;
  const parts = [
    // Sockel & Bastionsmauer (achteckig)
    part(cyl(0.3, 0.33, 0.05, 8), stoneDark, { y: 0.025, ry: Math.PI / 8 }),
    part(cyl(0.27, 0.29, 0.15, 8), stone, { y: 0.125, ry: Math.PI / 8 }),
    part(cyl(0.285, 0.285, 0.025, 8), stoneDark, { y: 0.21, ry: Math.PI / 8 }),
    // Tor
    part(box(0.09, 0.1, 0.02), MAT.dark, { y: 0.1, z: 0.27 }),
    part(cyl(0.045, 0.045, 0.02, 10, 1), MAT.dark, { y: 0.15, z: 0.27, rx: Math.PI / 2 }),
    // Mittelturm
    part(cyl(0.13, 0.15, 0.3, 12), 0xc2b6a2, { y: 0.35 }),
    part(cyl(0.16, 0.16, 0.04, 12), stoneDark, { y: FORT_TOP - 0.02 }),
    part(box(0.02, 0.05, 0.006), MAT.dark, { y: 0.38, z: 0.143 }),
  ];
  // Zinnen auf der Bastionsmauer
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    parts.push(part(box(0.05, 0.05, 0.035), stone, {
      x: Math.cos(a) * 0.265, y: 0.245, z: Math.sin(a) * 0.265, ry: -a,
    }));
  }
  // Zinnen auf dem Turm
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push(part(box(0.045, 0.045, 0.03), 0xc2b6a2, {
      x: Math.cos(a) * 0.145, y: FORT_TOP + 0.02, z: Math.sin(a) * 0.145, ry: -a,
    }));
  }
  return mergeParts(parts);
}

/** Alle Typen, die PropLayer kennt. Höhe = ungefähre Modellhöhe (für Helm-Abstand). */
export const PROP_BUILDERS = {
  cypress, umbrellaPine, palm, olive, roundTree, bush, rock, dune,
  houseTerracotta, houseMud, houseWhite, domeHouse, houseBrick, cottage,
  domeTemple, columnRuin, obelisk, plaza, cropRow, boat, reeds, fort,
};


/**
 * Sammelt Platzierungen und baut daraus je Typ ein InstancedMesh.
 */
export class PropLayer {
  constructor() {
    this.items = new Map(); // typ → [{matrix, color}]
  }

  /**
   * @param {string} type  Schlüssel aus PROP_BUILDERS
   * @param {number} x,y,z Position (Unterkante)
   * @param {{ry?: number, s?: number, color?: number}} opts color = Einfärbung (multipliziert)
   */
  add(type, x, y, z, { ry = 0, s = 1, color = 0xffffff } = {}) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
      new THREE.Vector3(s, s, s),
    );
    if (!this.items.has(type)) this.items.set(type, []);
    this.items.get(type).push({ matrix: m, color });
  }

  /** Baut alle InstancedMeshes und gibt sie als Gruppe zurück. */
  build() {
    const group = new THREE.Group();
    group.name = 'props';
    const c = new THREE.Color();
    for (const [type, list] of this.items) {
      const geo = PROP_BUILDERS[type]();
      const mesh = new THREE.InstancedMesh(geo, vertexColorMaterial, list.length);
      mesh.name = 'prop:' + type;
      mesh.castShadow = type !== 'plaza' && type !== 'cropRow';
      mesh.receiveShadow = true;
      list.forEach((item, i) => {
        mesh.setMatrixAt(i, item.matrix);
        mesh.setColorAt(i, c.setHex(item.color));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
    }
    return group;
  }
}
