/*
 * 3D-Helm-Symbole der Zivilisationen (+ schlichter Marker für neutrale Felder).
 *
 * Jeder Helm ist eine verschmolzene Geometrie (ca. 1 Einheit groß, Unterkante y = 0,
 * Gesicht zeigt nach +z) und steht auf einem Sockel in der Farbe der Zivilisation.
 *   Rom:          Bronze-Kalotte, roter QUER-Kamm, Wangenklappen, Nackenschutz
 *   Ägypten:      hohe blaue Pharaonenkrone mit Goldbändern, Kobra (Uräus), Kopftuch-Laschen
 *   Griechenland: Korinthischer Helm mit Gesichtsschutz, Augenschlitz, hoher blauer LÄNGS-Kamm
 *   Babylon:      spitzer Kegelhelm, Gold mit Lapis-Bändern, grüner Federbusch
 *   Neutral:      einfache graue Spielfigur
 */
import {
  part, mergeParts, box, cyl, sphere, hemisphere, cone,
} from './geometryUtils.js';
import * as THREE from 'three';
import { CIV_COLORS, MAT } from './palette.js';

function pedestal(color) {
  return [
    part(cyl(0.5, 0.55, 0.1, 20), color, { y: 0.05 }),
    part(cyl(0.53, 0.53, 0.025, 20), MAT.gold, { y: 0.11 }),
  ];
}

function romanHelmet() {
  const y = 0.32; // Höhe des Kalotten-Ansatzes
  return mergeParts([
    ...pedestal(CIV_COLORS.rome),
    part(hemisphere(0.42, 18, 9), 0xb8913f, { y, sy: 1.05 }),
    part(cyl(0.43, 0.44, 0.09, 18), 0xa47c33, { y: y - 0.03 }),
    // Stirnschirm
    part(box(0.5, 0.035, 0.16), 0xc9a24a, { y: y + 0.03, z: 0.38, rx: 0.25 }),
    // Wangenklappen
    part(box(0.05, 0.26, 0.2), 0xb8913f, { x: 0.39, y: y - 0.12, z: 0.13, rz: 0.12 }),
    part(box(0.05, 0.26, 0.2), 0xb8913f, { x: -0.39, y: y - 0.12, z: 0.13, rz: -0.12 }),
    // Nackenschutz
    part(box(0.62, 0.04, 0.24), 0xa47c33, { y: y - 0.06, z: -0.42, rx: -0.35 }),
    // Roter Querkamm (von Ohr zu Ohr)
    part(new THREE.TorusGeometry(0.36, 0.06, 6, 18, Math.PI), 0xc0281e, { y: y + 0.1, sz: 1.8 }),
    part(box(0.06, 0.12, 0.06), 0x8c6a2a, { y: y + 0.44 }),
  ]);
}

function pharaohHelmet() {
  const y = 0.12;
  const parts = [
    ...pedestal(CIV_COLORS.egypt),
    // Goldener Stirnreif
    part(cyl(0.42, 0.42, 0.08, 18), MAT.gold, { y: y + 0.04 }),
    // Blaue Krone (nach oben breiter, oben abgerundet)
    part(cyl(0.44, 0.38, 0.5, 18), 0x2448a0, { y: y + 0.33 }),
    part(sphere(0.44, 18, 9), 0x2448a0, { y: y + 0.58, sy: 0.45 }),
  ];
  // Goldene Punkte/Bänder auf der Krone
  for (const by of [0.22, 0.42]) {
    parts.push(part(cyl(0.405 + by * 0.12, 0.405 + by * 0.12, 0.03, 18), MAT.gold, { y: y + by }));
  }
  // Kobra (Uräus) vorne
  parts.push(part(cyl(0.035, 0.05, 0.16, 8), MAT.gold, { y: y + 0.2, z: 0.42 }));
  parts.push(part(sphere(0.055, 8, 6), MAT.gold, { y: y + 0.3, z: 0.44, sz: 0.6 }));
  // Gestreifte Kopftuch-Laschen links/rechts
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      parts.push(part(box(0.08, 0.06, 0.16), k % 2 ? MAT.gold : 0x2448a0, {
        x: sx * 0.44, y: y + 0.22 - k * 0.055, z: 0.16,
      }));
    }
  }
  return mergeParts(parts);
}

function greekHelmet() {
  const y = 0.3;
  return mergeParts([
    ...pedestal(CIV_COLORS.greece),
    part(hemisphere(0.4, 18, 9), 0xc28a3c, { y: y + 0.08 }),
    // Gesichts- und Nackenschutz (geschlossene Form)
    part(cyl(0.4, 0.36, 0.3, 18), 0xb27c32, { y: y - 0.07 }),
    // Augenschlitz (T-Form) + Nasenschutz
    part(box(0.42, 0.07, 0.06), 0x231a14, { y: y + 0.02, z: 0.35 }),
    part(box(0.1, 0.2, 0.06), 0x231a14, { y: y - 0.1, z: 0.35 }),
    part(box(0.05, 0.12, 0.05), 0xc9963f, { y: y - 0.02, z: 0.39 }),
    // Hoher Längskamm (Stirn → Nacken) in Blau mit dunklem Halter
    part(box(0.06, 0.08, 0.5), 0x5a4426, { y: y + 0.49 }),
    part(new THREE.TorusGeometry(0.34, 0.07, 6, 18, Math.PI), 0x2f62b0, { y: y + 0.24, ry: Math.PI / 2, sz: 1.6 }),
  ]);
}

function babylonHelmet() {
  const y = 0.12;
  const parts = [
    ...pedestal(CIV_COLORS.babylon),
    part(cyl(0.38, 0.4, 0.08, 18), MAT.lapis, { y: y + 0.04 }),
    part(cone(0.36, 0.78, 18), 0xd6a843, { y: y + 0.08 + 0.39 }),
    part(cyl(0.04, 0.05, 0.06, 8), MAT.gold, { y: y + 0.9 }),
    // Federbusch oben
    part(cone(0.07, 0.22, 8), 0x2f8f57, { y: y + 1.02 }),
  ];
  // Lapis-Bänder um den Kegel
  for (const [by, r] of [[0.2, 0.28], [0.4, 0.19]]) {
    parts.push(part(cyl(r, r + 0.02, 0.05, 18), MAT.lapis, { y: y + 0.08 + by }));
  }
  // Ohrenschutz
  parts.push(part(box(0.06, 0.2, 0.2), 0xc2933a, { x: 0.37, y: y - 0.02 }));
  parts.push(part(box(0.06, 0.2, 0.2), 0xc2933a, { x: -0.37, y: y - 0.02 }));
  return mergeParts(parts);
}

function neutralMarker() {
  return mergeParts([
    part(cyl(0.38, 0.42, 0.1, 16), 0x7d786f, { y: 0.05 }),
    part(cone(0.24, 0.5, 14), 0xa29d92, { y: 0.35 }),
    part(sphere(0.17, 12, 8), 0xb3aea3, { y: 0.66 }),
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
 *   archerDetails – Haut, Helm, Bogen, Köcher (ungetönt)
 */
export function archerTunic() {
  return mergeParts([
    part(cyl(0.16, 0.24, 0.42, 10), 0xffffff, { y: 0.21 }),       // Gewand
    part(cyl(0.11, 0.15, 0.16, 10), 0xffffff, { y: 0.5 }),        // Oberkörper
    part(box(0.07, 0.24, 0.07), 0xffffff, { x: 0.17, y: 0.48, rz: -0.9 }),  // Arm (Bogen)
    part(box(0.07, 0.22, 0.07), 0xffffff, { x: -0.12, y: 0.5, z: 0.08, rx: -1.0 }), // Arm (Sehne)
  ]);
}

export function archerDetails() {
  const parts = [
    part(cyl(0.2, 0.2, 0.03, 12), 0x5a4632, { y: 0.015 }),        // Standplatte
    part(sphere(0.1, 12, 8), 0xe2b48c, { y: 0.66 }),               // Kopf
    part(hemisphere(0.11, 12, 6), 0x8c6a3a, { y: 0.68 }),          // Lederkappe
    part(cyl(0.05, 0.05, 0.3, 8), 0x6a4a2a, { x: -0.12, y: 0.5, z: -0.12, rx: 0.3 }), // Köcher
    part(new THREE.TorusGeometry(0.24, 0.016, 5, 14, Math.PI * 1.1), 0x6b4423, {
      x: 0.32, y: 0.5, rz: -Math.PI * 0.55, ry: 0.2,
    }),                                                             // Bogen
    part(cyl(0.004, 0.004, 0.46, 4), 0xeeeeee, { x: 0.28, y: 0.5, ry: 0.2 }), // Sehne
    part(cyl(0.008, 0.008, 0.36, 4), 0x8a6a3a, { x: 0.12, y: 0.5, z: 0.04, rz: Math.PI / 2 }), // Pfeil
  ];
  for (let i = 0; i < 3; i++) {
    parts.push(part(cone(0.02, 0.06, 4), 0xdddddd, { x: -0.12 + i * 0.02, y: 0.69, z: -0.17 }));
  }
  return mergeParts(parts);
}

/** Ungefähre Höhe eines Helms in eigenen Einheiten (für Schild-Abstand). */
export const HELMET_HEIGHT = 1.0;
