/*
 * 3D-Helm-Symbole der Zivilisationen (+ schlichter Marker für neutrale Gebiete)
 * und der Schütze auf dem Fort.
 *
 * Fein proportionierte Drehformen (lathe) statt Bauklötze. Jeder Helm ist eine
 * verschmolzene Geometrie, ca. 1 Einheit hoch, Gesicht zeigt nach +z, und steht
 * auf einem flachen Ring in der Farbe der Zivilisation.
 *   Rom:          Bronze-Galea mit Stirnschirm, Wangenklappen, Nackenschirm, rotem QUER-Kamm
 *   Ägypten:      gestreiftes Nemes-Kopftuch (Blau/Gold) mit Kobra (Uräus)
 *   Griechenland: korinthischer Helm mit T-Schlitz und hohem blauem LÄNGS-Kamm
 *   Babylon:      spitzer, ausgestellter Goldhelm mit Lapis-Bändern und grüner Feder
 *   Neutral:      schlanke graue Spielfigur
 */
import * as THREE from 'three';
import { part, mergeParts, box, cyl, sphere, cone, lathe } from './geometryUtils.js';
import { CIV_COLORS, MAT } from './palette.js';

/** Flacher Sockelring in Besitzfarbe mit Goldkante. */
function pedestal(color) {
  return [
    part(cyl(0.34, 0.37, 0.06, 24), color, { y: 0.03 }),
    part(cyl(0.355, 0.355, 0.014, 24), MAT.gold, { y: 0.064 }),
  ];
}

/** Kamm aus vielen dünnen Borsten entlang eines Bogens (wirkt fein statt klobig). */
function crest(parts, { radius, y, color, transverse, count = 15, thickness = 0.05, depth = 0.12 }) {
  for (let i = 0; i <= count; i++) {
    const a = (i / count) * Math.PI;
    const x = Math.cos(a) * radius;
    const yy = y + Math.sin(a) * radius;
    const t = transverse
      ? { x, y: yy, rz: a - Math.PI / 2 }
      : { z: x, y: yy, rx: -(a - Math.PI / 2) };
    parts.push(part(box(transverse ? thickness : depth, 0.12, transverse ? depth : thickness), color, t));
  }
}

function romanHelmet() {
  const bronze = 0xc39a4a;
  const p = [
    ...pedestal(CIV_COLORS.rome),
    // Kalotte (glatte Drehform)
    part(lathe([[0.3, 0], [0.31, 0.12], [0.28, 0.26], [0.18, 0.37], [0, 0.41]], 20), bronze, { y: 0.14 }),
    part(cyl(0.315, 0.315, 0.03, 20), 0xa47e36, { y: 0.17 }),
    // Stirnschirm
    part(box(0.34, 0.018, 0.09), 0xd1ab55, { y: 0.23, z: 0.3, rx: 0.3 }),
    // Wangenklappen
    part(box(0.03, 0.2, 0.14), bronze, { x: 0.29, y: 0.07, z: 0.1, rz: 0.1 }),
    part(box(0.03, 0.2, 0.14), bronze, { x: -0.29, y: 0.07, z: 0.1, rz: -0.1 }),
    // Nackenschirm
    part(box(0.44, 0.02, 0.16), 0xa47e36, { y: 0.13, z: -0.3, rx: -0.4 }),
    // Kamm-Halter
    part(box(0.05, 0.05, 0.05), 0x8c6a2a, { y: 0.56 }),
  ];
  crest(p, { radius: 0.27, y: 0.42, color: 0xc0281e, transverse: true });
  return mergeParts(p);
}

function pharaohHelmet() {
  const blue = 0x2a4fa8;
  const p = [...pedestal(CIV_COLORS.egypt)];
  // Nemes: gestreifte Haube aus abwechselnden Bändern (Blau/Gold)
  const profile = [[0.27, 0], [0.29, 0.1], [0.3, 0.2], [0.28, 0.3], [0.22, 0.4], [0.12, 0.47], [0, 0.49]];
  for (let i = 0; i < profile.length - 1; i++) {
    p.push(part(lathe([profile[i], profile[i + 1]], 20), i % 2 ? MAT.gold : blue, { y: 0.1 }));
  }
  // Stirnband & Kobra (Uräus)
  p.push(part(cyl(0.3, 0.3, 0.04, 20), MAT.gold, { y: 0.2 }));
  p.push(part(cyl(0.016, 0.022, 0.1, 8), MAT.gold, { y: 0.27, z: 0.29 }));
  p.push(part(sphere(0.035, 8, 6), MAT.gold, { y: 0.33, z: 0.3, sz: 0.55 }));
  // Gestreifte Laschen vorne links/rechts
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      p.push(part(box(0.09, 0.045, 0.05), k % 2 ? MAT.gold : blue, {
        x: sx * 0.24, y: 0.25 - k * 0.045, z: 0.2, rz: sx * 0.08,
      }));
    }
  }
  // Zopf hinten
  p.push(part(cyl(0.05, 0.035, 0.2, 10), blue, { y: 0.12, z: -0.26 }));
  return mergeParts(p);
}

function greekHelmet() {
  const bronze = 0xc2893a;
  const p = [
    ...pedestal(CIV_COLORS.greece),
    // Geschlossene korinthische Form (Kalotte + Gesichtsschutz in einem Profil)
    part(lathe([[0.25, 0], [0.29, 0.1], [0.3, 0.24], [0.27, 0.36], [0.17, 0.46], [0, 0.5]], 20), bronze, { y: 0.07 }),
    // T-Schlitz (Augen + Mund) und Nasenschutz
    part(box(0.3, 0.05, 0.04), 0x241a12, { y: 0.32, z: 0.27 }),
    part(box(0.07, 0.17, 0.04), 0x241a12, { y: 0.2, z: 0.27 }),
    part(box(0.035, 0.12, 0.03), 0xd29c48, { y: 0.27, z: 0.3 }),
    // Kammhalter
    part(box(0.04, 0.06, 0.34), 0x5a4426, { y: 0.58 }),
  ];
  crest(p, { radius: 0.3, y: 0.5, color: 0x2f62b0, transverse: false, depth: 0.05, thickness: 0.06 });
  return mergeParts(p);
}

function babylonHelmet() {
  const p = [
    ...pedestal(CIV_COLORS.babylon),
    // Ausgestellter, spitzer Helm (elegante Kurve)
    part(lathe([[0.3, 0], [0.27, 0.06], [0.24, 0.16], [0.19, 0.3], [0.12, 0.45], [0.05, 0.58], [0, 0.64]], 20), 0xd9ab44, { y: 0.07 }),
    part(cyl(0.305, 0.305, 0.04, 20), MAT.lapis, { y: 0.1 }),
    part(cyl(0.008, 0.012, 0.1, 6), MAT.gold, { y: 0.75 }),
    // Federbusch
    part(cone(0.04, 0.16, 8), 0x2f8f57, { y: 0.86, rz: 0.25, x: 0.03 }),
  ];
  // Lapis-Bänder
  for (const [y, r] of [[0.28, 0.215], [0.45, 0.15]]) p.push(part(cyl(r, r + 0.01, 0.03, 20), MAT.lapis, { y }));
  // Ohrenschutz
  p.push(part(box(0.03, 0.14, 0.14), 0xc2933a, { x: 0.28, y: 0.04 }));
  p.push(part(box(0.03, 0.14, 0.14), 0xc2933a, { x: -0.28, y: 0.04 }));
  return mergeParts(p);
}

function neutralMarker() {
  return mergeParts([
    part(cyl(0.26, 0.29, 0.06, 18), 0x7d786f, { y: 0.03 }),
    part(lathe([[0.16, 0], [0.12, 0.08], [0.07, 0.3], [0.1, 0.36], [0.06, 0.4], [0, 0.4]], 16), 0xa9a499, { y: 0.06 }),
    part(sphere(0.1, 14, 10), 0xb8b3a8, { y: 0.54 }),
  ]);
}

/** Geometrie je Marker-Typ (Schlüssel = Zivilisations-id oder 'neutral'). */
export const HELMET_BUILDERS = {
  rome: romanHelmet,
  egypt: pharaohHelmet,
  greece: greekHelmet,
  babylon: babylonHelmet,
  neutral: neutralMarker,
};

/*
 * Schütze auf dem Fort-Turm (ca. 1 Einheit groß). Zwei Teile:
 *   archerTunic   – Kleidung in Weiß, wird per Instanzfarbe in Besitzfarbe getönt
 *   archerDetails – Haut, Kappe, Bogen, Köcher (ungetönt)
 */
export function archerTunic() {
  return mergeParts([
    part(lathe([[0.15, 0], [0.12, 0.2], [0.09, 0.36], [0.07, 0.42], [0, 0.42]], 12), 0xffffff, { y: 0.03 }),
    part(box(0.045, 0.2, 0.045), 0xffffff, { x: 0.12, y: 0.36, z: 0.04, rz: -1.1 }),   // Bogenarm
    part(box(0.045, 0.18, 0.045), 0xffffff, { x: -0.06, y: 0.37, z: 0.08, rx: -1.2 }), // Sehnenarm
  ]);
}

export function archerDetails() {
  const parts = [
    part(cyl(0.14, 0.14, 0.03, 14), 0x5a4632, { y: 0.015 }),        // Standplatte
    part(sphere(0.075, 12, 8), 0xe2b48c, { y: 0.53 }),               // Kopf
    part(lathe([[0.082, 0], [0.08, 0.03], [0.05, 0.07], [0, 0.085]], 12), 0x7c7c78, { y: 0.54 }), // Eisenkappe
    part(cyl(0.035, 0.035, 0.22, 8), 0x6a4a2a, { x: -0.08, y: 0.36, z: -0.1, rx: 0.3 }), // Köcher
    part(new THREE.TorusGeometry(0.2, 0.011, 5, 16, Math.PI * 1.1), 0x6b4423, {
      x: 0.24, y: 0.4, rz: -Math.PI * 0.55, ry: 0.2,
    }),                                                               // Bogen
    part(cyl(0.003, 0.003, 0.38, 4), 0xeeeeee, { x: 0.21, y: 0.4, ry: 0.2 }), // Sehne
    part(cyl(0.006, 0.006, 0.3, 4), 0x8a6a3a, { x: 0.08, y: 0.4, z: 0.04, rz: Math.PI / 2 }), // Pfeil
  ];
  for (let i = 0; i < 3; i++) {
    parts.push(part(cone(0.014, 0.045, 4), 0xdddddd, { x: -0.09 + i * 0.015, y: 0.49, z: -0.14 }));
  }
  return mergeParts(parts);
}

/** Ungefähre Höhe eines Helms in eigenen Einheiten (für Schild-Abstand). */
export const HELMET_HEIGHT = 0.8;
