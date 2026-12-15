/*
 * Kleine, wiederkehrende Miniatur-Modelle: Häuser, Bäume, Felsen, Boote, Mauern, Fort …
 *
 * Jeder Typ wird einmal als verschmolzene Geometrie gebaut und dann über
 * PropLayer als InstancedMesh beliebig oft platziert (1 Zeichenaufruf pro Typ).
 * Maße in Brett-Einheiten (ein mittleres Gebiet ist ca. 1 × 1), Unterkante bei y = 0.
 *
 * Stil: fein proportioniert, abgefaste Kanten (bevelBox), Dachüberstände, kleine
 * Fenster/Türen, leichte Farbabstufungen – Modellbau statt Bauklotz.
 */
import * as THREE from 'three';
import {
  part, mergeParts, box, bevelBox, cyl, sphere, hemisphere, ico, cone, lathe, pyramid,
  gableRoof, triangle, vertexColorMaterial,
} from './geometryUtils.js';
import { MAT } from './palette.js';

const WIN = 0x3b3029;      // Fenster/Türen (dunkel)
const WOOD = 0x6e4c30;

/** Fensterreihe auf einer Hausseite (z = Vorderseite). */
function windows(parts, w, y, z, count, size = 0.014, color = WIN) {
  for (let i = 0; i < count; i++) {
    const x = -w / 2 + (w / (count + 1)) * (i + 1);
    parts.push(part(box(size, size * 1.3, 0.003), color, { x, y, z }));
  }
}

// ---- Bäume ---------------------------------------------------------------

function cypress() {
  return mergeParts([
    part(cyl(0.006, 0.008, 0.03, 5), MAT.trunk, { y: 0.015 }),
    part(lathe([[0, 0], [0.026, 0.03], [0.032, 0.09], [0.024, 0.16], [0.01, 0.21], [0, 0.23]], 7), 0x3d5a2f, { y: 0.02 }),
  ]);
}

function umbrellaPine() {
  return mergeParts([
    part(cyl(0.006, 0.009, 0.15, 5), 0x7a5a3c, { y: 0.075, rz: 0.12, x: 0.008 }),
    part(sphere(0.075, 9, 5), 0x4d6c33, { y: 0.17, x: 0.02, sy: 0.35 }),
    part(sphere(0.05, 8, 5), 0x5a7a3b, { y: 0.19, x: -0.025, z: 0.02, sy: 0.38 }),
    part(sphere(0.045, 8, 5), 0x46652f, { y: 0.175, x: 0.05, z: -0.02, sy: 0.35 }),
  ]);
}

function palm() {
  const parts = [];
  // leicht gebogener, schlanker Stamm aus Segmenten
  for (let k = 0; k < 4; k++) {
    parts.push(part(cyl(0.0055 - k * 0.0006, 0.0065 - k * 0.0006, 0.055, 5), k % 2 ? 0x9a7a52 : 0x8b6a45, {
      x: k * k * 0.0025, y: 0.028 + k * 0.052, rz: -0.05 * k,
    }));
  }
  const topX = 0.024;
  const topY = 0.215;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    parts.push(part(box(0.09, 0.003, 0.018), i % 2 ? 0x5f8a3a : 0x6f9a42, {
      x: topX + Math.cos(a) * 0.04, y: topY - 0.012, z: Math.sin(a) * 0.04, ry: -a, rz: -0.5,
    }));
  }
  parts.push(part(sphere(0.012, 6, 4), 0x6a4a2a, { x: topX, y: topY - 0.01 })); // Datteln
  return mergeParts(parts);
}

function olive() {
  return mergeParts([
    part(cyl(0.006, 0.01, 0.045, 5), 0x7a6a55, { y: 0.022, rz: 0.2 }),
    part(ico(0.04), 0x8a9a62, { y: 0.07, x: 0.008, sy: 0.7 }),
    part(ico(0.028), 0xa3ad80, { y: 0.085, x: 0.035, z: 0.01, sy: 0.7 }),
    part(ico(0.026), 0x7d8f58, { y: 0.08, x: -0.025, z: -0.012, sy: 0.7 }),
  ]);
}

function roundTree() {
  return mergeParts([
    part(cyl(0.006, 0.009, 0.06, 5), MAT.trunk, { y: 0.03 }),
    part(ico(0.045), 0x5d8a3a, { y: 0.095 }),
    part(ico(0.032), 0x6c9a45, { y: 0.11, x: 0.03, z: 0.01 }),
    part(ico(0.03), 0x507d33, { y: 0.085, x: -0.028, z: -0.01 }),
  ]);
}

/** Nadelbaum für Berge und Hügel (gestufte Kegel). */
function conifer() {
  return mergeParts([
    part(cyl(0.005, 0.007, 0.03, 5), 0x6a4a30, { y: 0.015 }),
    part(cone(0.04, 0.08, 7), 0x35553a, { y: 0.06 }),
    part(cone(0.032, 0.07, 7), 0x3d5f40, { y: 0.1 }),
    part(cone(0.022, 0.06, 7), 0x456a46, { y: 0.135 }),
  ]);
}

function bush() {
  return mergeParts([
    part(ico(0.03), 0x678f43, { y: 0.02, sy: 0.7 }),
    part(ico(0.022), 0x7aa04e, { y: 0.02, x: 0.028, sy: 0.7 }),
    part(ico(0.018), 0x5c8239, { y: 0.016, x: -0.022, z: 0.012, sy: 0.7 }),
  ]);
}

function rock() {
  return mergeParts([
    part(new THREE.DodecahedronGeometry(0.035, 0), 0xa59b8e, { y: 0.015, sy: 0.65, ry: 0.4 }),
    part(new THREE.DodecahedronGeometry(0.022, 0), 0x938a7e, { y: 0.01, x: 0.035, z: 0.015 }),
  ]);
}

/** Größere Felsformation (Bergflanken). */
function rockBig() {
  return mergeParts([
    part(new THREE.DodecahedronGeometry(0.07, 0), 0x9a9286, { y: 0.03, sy: 0.75 }),
    part(new THREE.DodecahedronGeometry(0.05, 0), 0x8a8276, { y: 0.03, x: 0.06, z: -0.02, sy: 0.9, ry: 1 }),
    part(new THREE.DodecahedronGeometry(0.035, 0), 0xaaa296, { y: 0.02, x: -0.05, z: 0.03 }),
  ]);
}

function dune() {
  return mergeParts([part(sphere(0.14, 12, 6), 0xe4c78f, { sy: 0.14, sz: 0.6 })]);
}

function reeds() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    parts.push(part(cyl(0.002, 0.003, 0.05, 3), 0x7d8f45, { y: 0.025, x: (i - 2.5) * 0.008, z: (i % 2) * 0.007, rz: (i - 2.5) * 0.1 }));
  }
  return mergeParts(parts);
}

// ---- Häuser ----------------------------------------------------------------

/** Römisches Stadthaus: Putz, Terrakotta-Satteldach mit Überstand, Fenster. */
function houseTerracotta() {
  const p = [
    part(bevelBox(0.11, 0.085, 0.09, 0.006), 0xe9d6b6, { y: 0.0425 }),
    part(box(0.112, 0.008, 0.092), 0xd2bd99, { y: 0.004 }),
    part(gableRoof(0.128, 0.045, 0.106), 0xb9542f, { y: 0.085 }),
    part(box(0.004, 0.004, 0.108), 0x8f3d22, { y: 0.131 }),
    part(box(0.012, 0.03, 0.012), 0xcdb894, { x: 0.03, y: 0.12, z: -0.02 }),
    part(box(0.02, 0.034, 0.003), WIN, { y: 0.017, z: 0.0455 }),
  ];
  windows(p, 0.11, 0.06, 0.0455, 2);
  return mergeParts(p);
}

/** Römische Villa mit Säulen-Vorhalle (L-Form). */
function villa() {
  const p = [
    part(bevelBox(0.16, 0.08, 0.09, 0.006), 0xecdcbf, { y: 0.04 }),
    part(bevelBox(0.07, 0.08, 0.07, 0.006), 0xe4d2b0, { x: 0.05, y: 0.04, z: 0.075 }),
    part(gableRoof(0.18, 0.045, 0.106), 0xb4512d, { y: 0.08 }),
    part(gableRoof(0.086, 0.04, 0.086), 0xa94a29, { x: 0.05, y: 0.08, z: 0.075, ry: Math.PI / 2 }),
    part(box(0.09, 0.006, 0.04), 0xd7c6a6, { x: -0.035, y: 0.003, z: 0.065 }),
    part(box(0.09, 0.008, 0.04), 0xb4512d, { x: -0.035, y: 0.072, z: 0.065 }),
  ];
  for (let i = 0; i < 4; i++) p.push(part(cyl(0.004, 0.004, 0.066, 6), 0xf6efe0, { x: -0.072 + i * 0.025, y: 0.039, z: 0.08 }));
  windows(p, 0.16, 0.055, 0.0455, 3);
  return mergeParts(p);
}

/** Ägyptisches Lehmhaus: Flachdach mit Brüstung, Dachpergola. */
function houseMud() {
  const p = [
    part(bevelBox(0.1, 0.075, 0.1, 0.006), 0xdfc391, { y: 0.0375 }),
    part(box(0.104, 0.012, 0.104), 0xcdae7a, { y: 0.081 }),
    part(bevelBox(0.045, 0.035, 0.045, 0.004), 0xd8ba84, { x: -0.022, y: 0.1, z: -0.022 }),
    part(box(0.05, 0.004, 0.045), 0x8a6a40, { x: 0.022, y: 0.115, z: 0.022 }),
    part(box(0.02, 0.032, 0.003), WIN, { y: 0.016, z: 0.0505 }),
  ];
  for (const [x, z] of [[0, 0], [0.045, 0], [0, 0.042], [0.045, 0.042]]) {
    p.push(part(cyl(0.002, 0.002, 0.03, 4), 0x7a5a35, { x: x + 0.0, y: 0.1, z: z + 0.0 }));
  }
  windows(p, 0.1, 0.055, 0.0505, 2, 0.011);
  return mergeParts(p);
}

/** Griechisches Haus: weiß, flaches Dach, blaue Tür/Läden. */
function houseWhite() {
  const p = [
    part(bevelBox(0.09, 0.08, 0.08, 0.007), MAT.marble, { y: 0.04 }),
    part(box(0.094, 0.008, 0.084), 0xe6dfcf, { y: 0.083 }),
    part(box(0.02, 0.034, 0.003), MAT.aegeanBlue, { y: 0.017, z: 0.0405 }),
  ];
  windows(p, 0.09, 0.058, 0.0405, 2, 0.013, MAT.aegeanBlue);
  return mergeParts(p);
}

/** Griechisches Haus mit blauer Kuppel. */
function domeHouse() {
  return mergeParts([
    part(bevelBox(0.09, 0.075, 0.09, 0.007), MAT.marble, { y: 0.0375 }),
    part(cyl(0.032, 0.032, 0.02, 14), MAT.marble, { y: 0.085 }),
    part(hemisphere(0.034, 14, 7), 0x3a6fc0, { y: 0.095 }),
    part(cyl(0.003, 0.003, 0.02, 4), 0xeeeeee, { y: 0.135 }),
    part(box(0.02, 0.034, 0.003), MAT.aegeanBlue, { y: 0.017, z: 0.0455 }),
  ]);
}

/** Babylonisches Ziegelhaus: Zinnenkrone, blaues Band, Goldkante. */
function houseBrick() {
  const p = [
    part(bevelBox(0.1, 0.08, 0.09, 0.005), 0xc9a27a, { y: 0.04 }),
    part(box(0.102, 0.012, 0.092), MAT.lapis, { y: 0.07 }),
    part(box(0.104, 0.004, 0.094), MAT.gold, { y: 0.078 }),
    part(box(0.094, 0.006, 0.084), 0xb48c66, { y: 0.081 }), // Lehm-Flachdach
    part(box(0.02, 0.032, 0.003), WIN, { y: 0.016, z: 0.0455 }),
  ];
  for (let i = 0; i < 5; i++) {
    p.push(part(box(0.012, 0.014, 0.012), 0xbf9670, { x: -0.044 + i * 0.022, y: 0.087, z: 0.04 }));
    p.push(part(box(0.012, 0.014, 0.012), 0xbf9670, { x: -0.044 + i * 0.022, y: 0.087, z: -0.04 }));
  }
  return mergeParts(p);
}

/** Schlanker babylonischer Turm mit blauer Krone und Goldspitze. */
function brickTower() {
  return mergeParts([
    part(bevelBox(0.055, 0.19, 0.055, 0.005), 0xc49d74, { y: 0.095 }),
    part(box(0.064, 0.02, 0.064), MAT.lapis, { y: 0.19 }),
    part(box(0.07, 0.008, 0.07), MAT.gold, { y: 0.204 }),
    part(pyramid(0.04, 0.03), MAT.gold, { y: 0.208 }),
    part(box(0.012, 0.02, 0.003), WIN, { y: 0.14, z: 0.0305 }),
  ]);
}

/** Neutrales Fachwerk-Häuschen. */
function cottage() {
  const p = [
    part(bevelBox(0.08, 0.06, 0.065, 0.005), 0xeee3cc, { y: 0.03 }),
    part(gableRoof(0.094, 0.04, 0.078), 0x7d5236, { y: 0.06 }),
    part(box(0.004, 0.06, 0.004), 0x6b4a30, { x: -0.03, y: 0.03, z: 0.033 }),
    part(box(0.004, 0.06, 0.004), 0x6b4a30, { x: 0.03, y: 0.03, z: 0.033 }),
    part(box(0.016, 0.028, 0.003), WIN, { y: 0.014, z: 0.0335 }),
  ];
  return mergeParts(p);
}

/** Scheune für Gehöfte. */
function barn() {
  return mergeParts([
    part(bevelBox(0.11, 0.06, 0.07, 0.005), 0xa0603c, { y: 0.03 }),
    part(gableRoof(0.124, 0.05, 0.084), 0x5e4030, { y: 0.06, ry: Math.PI / 2 }),
    part(box(0.03, 0.04, 0.003), 0x6b3a20, { y: 0.02, z: 0.0355 }),
  ]);
}

/** Rundtempel mit Kuppel und Säulenvorhalle (römisches Kuppel-Motiv). */
function domeTemple() {
  const p = [
    part(cyl(0.085, 0.09, 0.012, 18), 0xd8c9ad, { y: 0.006 }),
    part(cyl(0.075, 0.075, 0.08, 18), MAT.travertine, { y: 0.052 }),
    part(hemisphere(0.077, 18, 8), 0xa4a19a, { y: 0.092 }),
    part(cyl(0.016, 0.016, 0.008, 10), 0x8a8780, { y: 0.17 }),
    part(box(0.12, 0.012, 0.055), MAT.travertine, { y: 0.006, z: 0.095 }),
    part(box(0.12, 0.012, 0.055), MAT.travertine, { y: 0.088, z: 0.095 }),
    part(gableRoof(0.126, 0.03, 0.055), 0xb4512d, { y: 0.094, z: 0.095 }),
  ];
  for (let i = 0; i < 4; i++) p.push(part(cyl(0.0055, 0.0055, 0.07, 8), MAT.marble, { y: 0.047, x: -0.048 + i * 0.032, z: 0.112 }));
  return mergeParts(p);
}

/** Kleiner griechischer Säulentempel. */
function templeSmall() {
  const p = [
    part(box(0.13, 0.01, 0.085), 0xe8e1d1, { y: 0.005 }),
    part(box(0.12, 0.008, 0.075), MAT.marble, { y: 0.014 }),
    part(box(0.122, 0.01, 0.077), MAT.marble, { y: 0.077 }),
    part(box(0.124, 0.006, 0.079), MAT.aegeanBlue, { y: 0.085 }),
    part(gableRoof(0.084, 0.03, 0.13), 0xf1ebdd, { y: 0.088, ry: Math.PI / 2 }),
  ];
  for (let i = 0; i < 5; i++) {
    for (const z of [-0.03, 0.03]) p.push(part(cyl(0.0045, 0.005, 0.055, 7), MAT.marble, { x: -0.05 + i * 0.025, y: 0.045, z }));
  }
  return mergeParts(p);
}

function columnRuin() {
  return mergeParts([
    part(box(0.035, 0.01, 0.035), MAT.travertine, { y: 0.005 }),
    part(cyl(0.01, 0.011, 0.11, 8), MAT.marble, { y: 0.065 }),
    part(box(0.03, 0.01, 0.03), MAT.travertine, { y: 0.125 }),
  ]);
}

function obelisk() {
  return mergeParts([
    part(box(0.04, 0.014, 0.04), MAT.sandstone, { y: 0.007 }),
    part(cyl(0.01, 0.016, 0.15, 4), 0xd9bb83, { y: 0.089, ry: Math.PI / 4 }),
    part(pyramid(0.02, 0.022), MAT.gold, { y: 0.164 }),
  ]);
}

function plaza() {
  return mergeParts([
    part(box(0.3, 0.008, 0.3), 0xa99d8b, { y: 0.004 }),
    part(box(0.22, 0.01, 0.22), 0xbab09e, { y: 0.005 }),
  ]);
}

function cropRow() {
  return mergeParts([part(box(0.3, 0.014, 0.028), 0xffffff, { y: 0.007 })]);
}

// ---- Stadt: Mauern, Hafen ----------------------------------------------------

/** Stadtmauer-Stück (entlang x, Länge 0.1) mit Zinnen. */
function wallSegment() {
  const p = [part(box(0.1, 0.05, 0.022), 0xb8ad9a, { y: 0.025 })];
  for (let i = 0; i < 4; i++) p.push(part(box(0.014, 0.012, 0.024), 0xab9f8b, { x: -0.04 + i * 0.027, y: 0.056 }));
  return mergeParts(p);
}

/** Runder Mauerturm. */
function wallTower() {
  const p = [
    part(cyl(0.024, 0.027, 0.08, 10), 0xb3a893, { y: 0.04 }),
    part(cyl(0.028, 0.028, 0.008, 10), 0xa1957f, { y: 0.084 }),
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.push(part(box(0.01, 0.012, 0.008), 0xb3a893, { x: Math.cos(a) * 0.024, y: 0.094, z: Math.sin(a) * 0.024, ry: -a }));
  }
  return mergeParts(p);
}

/** Holzsteg (Hafen). */
function dock() {
  const p = [part(box(0.16, 0.008, 0.035), 0x8a6a45, { y: 0.012 })];
  for (let i = 0; i < 4; i++) p.push(part(cyl(0.003, 0.003, 0.03, 4), WOOD, { x: -0.07 + i * 0.047, y: 0.005, z: 0.016 }));
  return mergeParts(p);
}

function boat() {
  return mergeParts([
    part(lathe([[0, 0], [0.018, 0.006], [0.022, 0.018], [0.02, 0.022]], 8), MAT.wood, { sx: 3.4, sz: 1 , rz: 0 }),
    part(box(0.03, 0.016, 0.022), MAT.woodDark, { y: 0.026, x: -0.03 }),
    part(cyl(0.0025, 0.0025, 0.1, 4), MAT.woodDark, { y: 0.07, x: 0.01 }),
    part(triangle(0.05, 0.075, 0.003), MAT.cloth, { y: 0.03, x: 0.013 }),
  ]);
}

// ---- Fort (graue Bastion mit Turm) --------------------------------------------

/*
 * Grauer Wehrturm auf niedriger Bastion – fein proportioniert:
 * Bastionsring mit Zinnen, runder Turm mit Gesimsbändern, Schießscharten
 * und Zinnenkranz. Auf der Plattform (Höhe FORT_TOP) steht der Schütze.
 */
export const FORT_TOP = 0.44;

function fort() {
  const stone = 0x9c9c98;
  const stoneLight = 0xaeadaa;
  const stoneDark = 0x84837f;
  const p = [
    // Bastion (achteckig, niedrig)
    part(cyl(0.2, 0.22, 0.03, 8), stoneDark, { y: 0.015, ry: Math.PI / 8 }),
    part(cyl(0.18, 0.195, 0.08, 8), stone, { y: 0.07, ry: Math.PI / 8 }),
    part(cyl(0.188, 0.188, 0.012, 8), stoneDark, { y: 0.116, ry: Math.PI / 8 }),
    part(box(0.05, 0.06, 0.012), 0x3a3530, { y: 0.045, z: 0.178 }),
    // Turm (leicht verjüngt, mit Gesimsbändern)
    part(lathe([[0.085, 0.1], [0.08, 0.25], [0.075, 0.4], [0, 0.4]], 16), stoneLight, {}),
    part(cyl(0.087, 0.087, 0.012, 16), stoneDark, { y: 0.2 }),
    part(cyl(0.094, 0.082, 0.03, 16), stone, { y: FORT_TOP - 0.03 }),
    part(cyl(0.096, 0.096, 0.01, 16), stoneDark, { y: FORT_TOP - 0.01 }),
  ];
  // Schießscharten am Turm
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    p.push(part(box(0.008, 0.03, 0.004), 0x2f2b27, { x: Math.cos(a) * 0.08, y: 0.3, z: Math.sin(a) * 0.08, ry: -a + Math.PI / 2 }));
  }
  // Zinnen auf Bastion und Turm
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    p.push(part(box(0.03, 0.028, 0.02), stone, { x: Math.cos(a) * 0.178, y: 0.135, z: Math.sin(a) * 0.178, ry: -a }));
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    p.push(part(box(0.022, 0.024, 0.016), stoneLight, { x: Math.cos(a) * 0.088, y: FORT_TOP + 0.012, z: Math.sin(a) * 0.088, ry: -a }));
  }
  return mergeParts(p);
}

/** Kleine Steinbrücke (spannt entlang x, ca. 0.3 lang). */
function bridge() {
  const stone = 0xb3a893;
  const p = [
    part(box(0.3, 0.014, 0.06), 0xa69a84, { y: 0.05 }),                       // Fahrbahn
    part(new THREE.TorusGeometry(0.075, 0.018, 6, 14, Math.PI), stone, { y: -0.01, sz: 3.2 }), // Bogen
    part(box(0.05, 0.06, 0.066), stone, { x: -0.14, y: 0.025 }),              // Widerlager
    part(box(0.05, 0.06, 0.066), stone, { x: 0.14, y: 0.025 }),
  ];
  for (const z of [-0.028, 0.028]) {
    p.push(part(box(0.3, 0.014, 0.006), 0x9a8f7a, { y: 0.064, z }));           // Brüstung
    for (let i = 0; i < 5; i++) p.push(part(box(0.008, 0.02, 0.008), 0x9a8f7a, { x: -0.12 + i * 0.06, y: 0.064, z }));
  }
  return mergeParts(p);
}

/** Alle Typen, die PropLayer kennt. */
export const PROP_BUILDERS = {
  cypress, umbrellaPine, palm, olive, roundTree, conifer, bush, rock, rockBig, dune, reeds,
  houseTerracotta, villa, houseMud, houseWhite, domeHouse, houseBrick, brickTower, cottage, barn,
  domeTemple, templeSmall, columnRuin, obelisk, plaza, cropRow,
  wallSegment, wallTower, dock, boat, fort, bridge,
};

/** Gebäude, die die Besitzfarbe ihres Gebiets annehmen (Bäume/Felsen bleiben natürlich). */
const TINTABLE = /house|House|villa|cottage|barn|Tower|Temple|temple|wall|dock/;
const TINT_STRENGTH = 0.45;

/**
 * Sammelt Platzierungen und baut daraus je Typ ein InstancedMesh.
 * Gebäude merken sich ihr Gebiet und werden mit recolor(owners) in Besitzfarbe getönt.
 */
export class PropLayer {
  constructor() {
    this.items = new Map(); // typ → [{matrix, color, territory}]
    this.meshes = [];       // [{ mesh, list, tint }]
  }

  /**
   * @param {string} type  Schlüssel aus PROP_BUILDERS
   * @param {number} x,y,z Position (Unterkante)
   * @param {{ry?, s?, sy?, color?, territory?}} opts color = Grundfärbung (multipliziert),
   *   territory = Gebiets-id (für die Besitzfarbe)
   */
  add(type, x, y, z, { ry = 0, s = 1, sy, color = 0xffffff, territory = null } = {}) {
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry),
      new THREE.Vector3(s, sy ?? s, s),
    );
    if (!this.items.has(type)) this.items.set(type, []);
    this.items.get(type).push({ matrix: m, color, territory });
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
      mesh.computeBoundingSphere();
      group.add(mesh);
      this.meshes.push({ mesh, list, tint: TINTABLE.test(type) });
    }
    return group;
  }

  /**
   * Gebäude in der Besitzfarbe ihres Gebiets tönen.
   * @param {Array<string|null>} owners Besitzer je Gebiets-id
   * @param {Object<string, number>} colors Farbe je Besitzer (CIV_COLORS)
   */
  recolor(owners, colors) {
    const base = new THREE.Color();
    const tint = new THREE.Color();
    const ownerColor = new THREE.Color();
    const white = new THREE.Color(0xffffff);
    for (const { mesh, list, tint: tintable } of this.meshes) {
      if (!tintable) continue;
      list.forEach((item, i) => {
        base.setHex(item.color);
        const owner = item.territory === null ? null : owners[item.territory];
        if (owner) base.multiply(tint.copy(white).lerp(ownerColor.setHex(colors[owner]), TINT_STRENGTH));
        mesh.setColorAt(i, base);
      });
      mesh.instanceColor.needsUpdate = true;
    }
  }
}
