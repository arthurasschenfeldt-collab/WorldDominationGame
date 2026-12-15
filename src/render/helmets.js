/*
 * Realistisch angelehnte 3D-Helme der Zivilisationen, neutraler Marker und
 * gerüstete Turmwächter für die Forts.
 *
 * Jeder Helm ist eine verschmolzene Geometrie (ca. 1 Einheit hoch, Gesicht nach +z).
 * Gezeichnet wird mit einem metallisch glänzenden Material (helmetMaterial), das die
 * Umgebungsspiegelung der Szene nutzt.
 *   Rom:          Galea aus Eisen/Silber mit goldenem Stirnschild, Goldband, Wangenklappen
 *                 mit Goldrand und Rosetten, ausgestelltem Nackenschutz
 *   Ägypten:      Pharao mit blau-gold gestreiftem Nemes-Kopftuch, Stirnband, Kobra,
 *                 breitem Schmuckkragen
 *   Griechenland: korinthischer Bronzehelm mit Augenöffnungen, Nasenschutz, Wangenstücken
 *                 und Rosshaar-Helmbusch
 *   Babylon:      Spangen-Kegelhelm aus Bronze mit Goldspangen, blauem Stirnband,
 *                 Nasal und Kettenbrünne
 */
import * as THREE from 'three';
import { part, mergeParts, box, cyl, sphere, cone, lathe } from './geometryUtils.js';
import { CIV_COLORS, MAT } from './palette.js';

/** Glänzendes Metall-Material (Vertex-Farben). */
export const helmetMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.55, // gebürstetes, mattes Metall statt Spiegelglanz
  metalness: 0.35,
});

const GOLD = 0xe2b44a;
const IRON = 0xc9cbcf;
const BRONZE = 0xc08a42;
const DARK = 0x1e1712;
const SKIN = 0x9a6a45;

/** Teil eines offenen Zylinder-/Kegelmantels (für Krempen, Nackenschutz, Kopftuch). */
const shell = (rTop, rBottom, h, thetaStart, thetaLength, seg = 18) =>
  new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, true, thetaStart, thetaLength);

/** Flacher Sockelring in Besitzfarbe mit Goldkante. */
function pedestal(color) {
  return [
    part(cyl(0.34, 0.37, 0.06, 28), color, { y: 0.03 }),
    part(cyl(0.355, 0.355, 0.014, 28), GOLD, { y: 0.064 }),
  ];
}

// ---- Rom: Galea ------------------------------------------------------------

function romanParts(y0 = 0.1) {
  const p = [
    // Kalotte (glatte Eisen-/Silberkuppel)
    part(lathe([[0.27, 0], [0.29, 0.1], [0.28, 0.2], [0.23, 0.3], [0.13, 0.37], [0, 0.39]], 24), IRON, { y: y0 + 0.12 }),
    part(cyl(0.29, 0.29, 0.12, 24), 0xb9bbbf, { y: y0 + 0.06 }),
    // Goldband und goldener Stirnschild (vorne ausgestellt)
    part(cyl(0.295, 0.295, 0.025, 24), GOLD, { y: y0 + 0.14 }),
    part(shell(0.29, 0.37, 0.03, -Math.PI * 0.42, Math.PI * 0.84), GOLD, { y: y0 + 0.19 }),
    // Ausgestellter Nackenschutz hinten mit Goldkante
    part(shell(0.28, 0.42, 0.1, Math.PI * 0.62, Math.PI * 0.76), IRON, { y: y0 + 0.02 }),
    part(shell(0.42, 0.43, 0.012, Math.PI * 0.62, Math.PI * 0.76), GOLD, { y: y0 - 0.032 }),
  ];
  // Wangenklappen mit Goldrahmen und Rosetten
  for (const sx of [-1, 1]) {
    const x = sx * 0.27;
    p.push(part(box(0.02, 0.2, 0.17), IRON, { x, y: y0 - 0.02, z: 0.1, rz: sx * 0.08 }));
    p.push(part(box(0.024, 0.016, 0.18), GOLD, { x, y: y0 + 0.08, z: 0.1 }));
    p.push(part(box(0.024, 0.016, 0.16), GOLD, { x: x - sx * 0.01, y: y0 - 0.12, z: 0.1 }));
    p.push(part(box(0.024, 0.2, 0.016), GOLD, { x, y: y0 - 0.02, z: 0.185 }));
    p.push(part(box(0.024, 0.2, 0.016), GOLD, { x, y: y0 - 0.02, z: 0.015 }));
    for (const zz of [0.06, 0.13]) {
      p.push(part(cyl(0.02, 0.02, 0.012, 10), GOLD, { x: x + sx * 0.012, y: y0 - 0.03, z: zz, rz: Math.PI / 2 }));
    }
  }
  // Nieten
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI * 0.35 + (i / 7) * Math.PI * 0.7;
    p.push(part(sphere(0.012, 6, 4), GOLD, { x: Math.sin(a) * 0.3, y: y0 + 0.1, z: Math.cos(a) * 0.3 }));
  }
  return p;
}

// ---- Ägypten: Nemes ---------------------------------------------------------

function egyptParts(y0 = 0.1, withCollar = true) {
  const BLUE = 0x24468f;
  const p = [
    // Gesicht
    part(sphere(0.2, 18, 14), SKIN, { y: y0 + 0.22, z: 0.05, sx: 0.95, sy: 1.15, sz: 0.95 }),
    part(box(0.045, 0.02, 0.01), DARK, { x: -0.075, y: y0 + 0.27, z: 0.23 }),
    part(box(0.045, 0.02, 0.01), DARK, { x: 0.075, y: y0 + 0.27, z: 0.23 }),
    part(box(0.03, 0.07, 0.04), 0x8a5c3a, { y: y0 + 0.21, z: 0.24 }),
    // Goldenes Stirnband + Kobra (Uräus)
    part(cyl(0.225, 0.225, 0.035, 24), GOLD, { y: y0 + 0.33, z: 0.03 }),
    part(cyl(0.014, 0.02, 0.08, 8), GOLD, { y: y0 + 0.38, z: 0.24 }),
    part(sphere(0.025, 8, 6), GOLD, { y: y0 + 0.43, z: 0.245, sz: 0.6 }),
  ];
  // Kopftuch-Haube: waagerechte Streifen Blau/Gold
  const cap = [[0.24, 0], [0.25, 0.05], [0.24, 0.1], [0.2, 0.15], [0.13, 0.2], [0, 0.22]];
  for (let i = 0; i < cap.length - 1; i++) {
    p.push(part(lathe([cap[i], cap[i + 1]], 24), i % 2 ? GOLD : BLUE, { y: y0 + 0.33, z: 0.0 }));
  }
  // Seitlich ausgestellte Tuchflügel (gestreift), hinten offen für den Zopf
  for (let k = 0; k < 6; k++) {
    const h = 0.055;
    const top = y0 + 0.33 - k * h;
    const rT = 0.245 + k * 0.012;
    p.push(part(shell(rT, rT + 0.012, h, Math.PI * 0.22, Math.PI * 1.56), k % 2 ? GOLD : BLUE, { y: top - h / 2 }));
  }
  // Vordere Laschen über der Brust (gestreift)
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      p.push(part(box(0.08, 0.04, 0.03), k % 2 ? GOLD : BLUE, { x: sx * 0.2, y: y0 + 0.09 - k * 0.04, z: 0.14 }));
    }
  }
  // Breiter Schmuckkragen (Usech)
  if (withCollar) {
    const rings = [[0.12, 0.2, GOLD], [0.2, 0.26, BLUE], [0.26, 0.31, GOLD], [0.31, 0.34, 0x2a8a8a]];
    for (const [r0, r1, c] of rings) p.push(part(lathe([[r1, 0], [r0, 0.03]], 24), c, { y: y0 - 0.06, sz: 0.75, z: 0.03 }));
  }
  return p;
}

// ---- Griechenland: korinthischer Helm --------------------------------------------

function greekParts(y0 = 0.1, crestColor = 0x2f62b0) {
  const p = [
    // geschlossene Bronzeform
    part(lathe([[0.24, 0], [0.27, 0.08], [0.285, 0.2], [0.27, 0.32], [0.2, 0.42], [0.1, 0.47], [0, 0.48]], 24), BRONZE, { y: y0 }),
    part(cyl(0.275, 0.275, 0.02, 24), 0xd6a35a, { y: y0 + 0.27 }),
    // mandelförmige Augenöffnungen
    part(sphere(0.055, 10, 6), DARK, { x: -0.09, y: y0 + 0.24, z: 0.24, sx: 1.3, sy: 0.55, sz: 0.5 }),
    part(sphere(0.055, 10, 6), DARK, { x: 0.09, y: y0 + 0.24, z: 0.24, sx: 1.3, sy: 0.55, sz: 0.5 }),
    // Nasenschutz und senkrechter Spalt zwischen den Wangenstücken
    part(box(0.03, 0.12, 0.03), 0xd39b52, { y: y0 + 0.19, z: 0.275 }),
    part(box(0.035, 0.12, 0.03), DARK, { y: y0 + 0.05, z: 0.26 }),
    // Helmbusch auf Halter (Rosshaar)
    part(box(0.03, 0.06, 0.3), 0x4a3520, { y: y0 + 0.5 }),
  ];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    p.push(part(box(0.055, 0.13, 0.045), i % 3 === 0 ? 0x1d2f5a : crestColor, {
      z: Math.cos(a) * 0.27, y: y0 + 0.45 + Math.sin(a) * 0.22, rx: -(a - Math.PI / 2),
    }));
  }
  return p;
}

// ---- Babylon: Spangenhelm -------------------------------------------------------

function babylonParts(y0 = 0.1) {
  const p = [
    // Kettenbrünne (Nacken)
    part(shell(0.25, 0.3, 0.16, Math.PI * 0.35, Math.PI * 1.3), 0x8e8e8a, { y: y0 + 0.02 }),
    // Kegel aus Bronze
    part(lathe([[0.26, 0], [0.25, 0.08], [0.21, 0.2], [0.15, 0.34], [0.08, 0.46], [0.02, 0.55], [0, 0.57]], 24), BRONZE, { y: y0 + 0.08 }),
    // Blaues Stirnband mit Goldnieten
    part(cyl(0.265, 0.265, 0.05, 24), MAT.lapis, { y: y0 + 0.1 }),
    // Nasal
    part(box(0.035, 0.15, 0.02), GOLD, { y: y0 + 0.02, z: 0.265 }),
    // Spitze
    part(cyl(0.008, 0.014, 0.08, 8), GOLD, { y: y0 + 0.68 }),
    part(sphere(0.022, 8, 6), GOLD, { y: y0 + 0.73 }),
  ];
  // Goldspangen entlang des Kegels
  // Spange vorab nach innen neigen (entlang der Kegelflanke), dann rundum verteilen
  const slant = Math.atan2(0.24, 0.47);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.push(part(box(0.03, 0.5, 0.014).rotateX(-slant), GOLD, {
      x: Math.sin(a) * 0.2, y: y0 + 0.33, z: Math.cos(a) * 0.2, ry: a,
    }));
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    p.push(part(sphere(0.012, 6, 4), GOLD, { x: Math.sin(a) * 0.27, y: y0 + 0.1, z: Math.cos(a) * 0.27 }));
  }
  return p;
}

/** Einfacher Eisenhelm für neutrale Wächter. */
function ironCapParts(y0 = 0.1) {
  return [
    part(lathe([[0.25, 0], [0.26, 0.08], [0.22, 0.2], [0.12, 0.28], [0, 0.3]], 20), 0x9a9c9e, { y: y0 }),
    part(cyl(0.3, 0.3, 0.02, 20), 0x8a8c8e, { y: y0 + 0.01 }),
  ];
}

const HELMET_PARTS = {
  rome: (y0) => romanParts(y0),
  egypt: (y0) => egyptParts(y0, false),
  greece: (y0) => greekParts(y0),
  babylon: (y0) => babylonParts(y0),
  neutral: (y0) => ironCapParts(y0),
};

function neutralMarker() {
  return mergeParts([
    part(cyl(0.26, 0.29, 0.06, 18), 0x7d786f, { y: 0.03 }),
    part(lathe([[0.16, 0], [0.12, 0.08], [0.07, 0.3], [0.1, 0.36], [0.06, 0.4], [0, 0.4]], 16), 0xa9a499, { y: 0.06 }),
    part(sphere(0.1, 14, 10), 0xb8b3a8, { y: 0.54 }),
  ]);
}

/** Geometrie je Marker-Typ (Schlüssel = Zivilisations-id oder 'neutral'). */
export const HELMET_BUILDERS = {
  rome: () => mergeParts([...pedestal(CIV_COLORS.rome), ...romanParts(0.16)]),
  egypt: () => mergeParts([...pedestal(CIV_COLORS.egypt), ...egyptParts(0.16)]),
  greece: () => mergeParts([...pedestal(CIV_COLORS.greece), ...greekParts(0.08)]),
  babylon: () => mergeParts([...pedestal(CIV_COLORS.babylon), ...babylonParts(0.06)]),
  neutral: neutralMarker,
};

/** Ungefähre Höhe eines Helms in eigenen Einheiten (für Schild-Abstand). */
export const HELMET_HEIGHT = 0.85;

// ---- Gerüsteter Turmwächter ---------------------------------------------------------

/*
 * Wächter (ca. 1 Einheit hoch) mit Beinschienen, Waffenrock und Lederstreifen in
 * Besitzfarbe, Metall-Brustpanzer, Rundschild in Besitzfarbe, Speer und dem Helm
 * seiner Zivilisation. Neutral: graue Eisenrüstung.
 */
export function guardGeometry(owner) {
  const color = CIV_COLORS[owner] ?? CIV_COLORS.neutral;
  const neutral = !CIV_COLORS[owner] || owner === 'neutral';
  const metal = neutral ? 0x8f9194 : owner === 'greece' || owner === 'babylon' ? BRONZE : IRON;
  const cloth = neutral ? 0x6f6a62 : color;
  const p = [
    part(cyl(0.16, 0.16, 0.03, 16), 0x4a3a2c, { y: 0.015 }),                  // Standplatte
    part(cyl(0.035, 0.03, 0.26, 8), metal, { x: -0.06, y: 0.16 }),              // Beinschienen
    part(cyl(0.035, 0.03, 0.26, 8), metal, { x: 0.06, y: 0.16 }),
    part(lathe([[0.15, 0], [0.13, 0.08], [0.11, 0.12]], 16), cloth, { y: 0.24 }), // Waffenrock
    part(lathe([[0.12, 0], [0.135, 0.08], [0.13, 0.16], [0.1, 0.22], [0, 0.23]], 16), metal, { y: 0.34 }), // Brustpanzer
    part(box(0.06, 0.05, 0.05), cloth, { x: -0.14, y: 0.53 }),                 // Schulterstücke
    part(box(0.06, 0.05, 0.05), cloth, { x: 0.14, y: 0.53 }),
    part(cyl(0.028, 0.025, 0.2, 8), 0xb98a63, { x: 0.15, y: 0.42, rz: 0.15 }),  // Arm (Speer)
    part(cyl(0.028, 0.025, 0.2, 8), 0xb98a63, { x: -0.15, y: 0.42, rz: -0.2 }), // Arm (Schild)
    part(sphere(0.075, 12, 10), 0xc8966c, { y: 0.63 }),                        // Kopf
    // Speer
    part(cyl(0.007, 0.007, 0.9, 6), 0x5c4128, { x: 0.18, y: 0.48 }),
    part(cone(0.02, 0.07, 6), 0xd8dade, { x: 0.18, y: 0.96 }),
    // Rundschild in Besitzfarbe mit Metallrand und Buckel
    part(cyl(0.13, 0.13, 0.025, 20), cloth, { x: -0.2, y: 0.4, z: 0.04, rz: Math.PI / 2, ry: 0.25 }),
    part(new THREE.TorusGeometry(0.13, 0.012, 6, 24), metal, { x: -0.215, y: 0.4, z: 0.04, ry: Math.PI / 2 + 0.25 }),
    part(sphere(0.03, 8, 6), metal, { x: -0.22, y: 0.4, z: 0.045 }),
  ];
  // Helm im Stil des Besitzers (verkleinert auf den Kopf gesetzt)
  const helmet = (neutral ? ironCapParts : HELMET_PARTS[owner])(0);
  for (const h of helmet) {
    const t = h.t;
    p.push(part(h.geometry, h.color, {
      ...t,
      x: (t.x || 0) * 0.3, y: 0.6 + (t.y || 0) * 0.3, z: (t.z || 0) * 0.3,
      sx: (t.sx ?? t.s ?? 1) * 0.3, sy: (t.sy ?? t.s ?? 1) * 0.3, sz: (t.sz ?? t.s ?? 1) * 0.3, s: undefined,
    }));
  }
  return mergeParts(p);
}
