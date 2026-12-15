/*
 * Malt die Gebietskarte als Textur – im Stil einer historischen Landkarte:
 *   - jedes Gebiet: Landschaftsfarbe gemischt mit der Besitzfarbe
 *     (neutral = helles Pergament-Grau)
 *   - kräftiges farbiges Band entlang der Gebietsgrenze
 *   - dunkle, fast schwarze Grenzlinien
 *   - Flüsse/Bucht, feine Papier-Körnung
 *
 * Teure Schritte (welches Pixel gehört zu welchem Gebiet, Grenzabstand) laufen
 * nur einmal. Bei Besitzwechsel wird nur neu eingefärbt (paint).
 * Zusätzlich: eine Leucht-Maske für das ausgewählte Gebiet (setSelected).
 */
import * as THREE from 'three';
import { mulberry32 } from '../game/rng.js';
import { CIV_COLORS } from './palette.js';
import { terrainColor } from './biomes.js';
import { waterDepth } from './water.js';

const BAND = 7;          // Breite des farbigen Grenzbands in Pixeln
const INK = [34, 26, 22]; // Farbe der Grenzlinien
const NEUTRAL_RGB = [205, 196, 172]; // Pergament-Grau für neutrale Gebiete
const GLOW_RES = 256;    // Auflösung der Auswahl-Maske

const toRgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

/**
 * @param {{locate:(u,v)=>number}} gen    Ergebnis von generateMap()
 * @param {{territories:Array}} mapData   state.map
 * @param {number} resolution             Texturgröße in Pixeln
 * @param {{heightAt:(u,v)=>number}} terrain Höhenprofil (Fels-/Schneefarbe an Bergen)
 */
export function createMapPainter(gen, mapData, resolution, terrain) {
  const R = resolution;
  const P = R * R;
  const uvOf = (i) => (i + 0.5) / R * 2 - 1;

  // --- 1) Pixel → Gebiet, Wasser, Körnung (einmalig) -------------------------
  const pixId = new Int16Array(P);
  const water = new Float32Array(P);
  const grain = new Uint8Array(P);
  const height = new Float32Array(P);
  const rng = mulberry32(4242);
  for (let y = 0; y < R; y++) {
    const v = uvOf(y);
    for (let x = 0; x < R; x++) {
      const u = uvOf(x);
      const i = y * R + x;
      pixId[i] = gen.locate(u, v);
      water[i] = waterDepth(u, v);
      height[i] = terrain.heightAt(u, v);
      grain[i] = Math.floor(rng() * 255);
    }
  }

  // --- 2) Abstand zur nächsten Grenze in Pixeln (Breitensuche, gedeckelt) ------
  const dist = new Uint8Array(P).fill(255);
  const queue = new Int32Array(P);
  let qh = 0;
  let qt = 0;
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < R; x++) {
      const i = y * R + x;
      const id = pixId[i];
      if (x === 0 || y === 0 || x === R - 1 || y === R - 1
        || pixId[i - 1] !== id || pixId[i + 1] !== id || pixId[i - R] !== id || pixId[i + R] !== id) {
        dist[i] = 0;
        queue[qt++] = i;
      }
    }
  }
  while (qh < qt) {
    const i = queue[qh++];
    const d = dist[i] + 1;
    if (d > BAND + 2) continue;
    const x = i % R;
    if (x > 0 && dist[i - 1] > d) { dist[i - 1] = d; queue[qt++] = i - 1; }
    if (x < R - 1 && dist[i + 1] > d) { dist[i + 1] = d; queue[qt++] = i + 1; }
    if (i >= R && dist[i - R] > d) { dist[i - R] = d; queue[qt++] = i - R; }
    if (i < P - R && dist[i + R] > d) { dist[i + R] = d; queue[qt++] = i + R; }
  }

  // --- 3) Textur -------------------------------------------------------------------
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = R;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(R, R);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const baseRgb = mapData.territories.map((t) => {
    const c = terrainColor(t);
    // THREE.Color ist linear → zurück nach sRGB für die Canvas-Pixel
    return toRgb(c.getHex());
  });

  /**
   * Karte neu einfärben.
   * @param {Array<string|null>} owners Besitzer je Gebiets-id
   */
  function paint(owners) {
    const ownerRgb = owners.map((o) => (o ? toRgb(CIV_COLORS[o]) : NEUTRAL_RGB));
    const fills = baseRgb.map((base, id) => {
      const oc = ownerRgb[id];
      const k = owners[id] ? 0.42 : 0.5;
      return [0, 1, 2].map((c) => base[c] * (1 - k) + oc[c] * k);
    });
    const data = image.data;
    for (let i = 0; i < P; i++) {
      const id = pixId[i];
      const d = dist[i];
      let r;
      let g;
      let b;
      if (d === 0) {
        [r, g, b] = INK;
      } else {
        const f = fills[id];
        r = f[0]; g = f[1]; b = f[2];
        if (d <= BAND) {
          // Farbiges Grenzband: nahe der Grenze kräftige Besitzfarbe
          const oc = ownerRgb[id];
          const s = owners[id] ? 0.75 * (1 - (d - 2) / (BAND - 1)) : 0.25 * (1 - (d - 2) / (BAND - 1));
          const dark = owners[id] ? 0.82 : 0.7;
          r = r * (1 - s) + oc[0] * dark * s;
          g = g * (1 - s) + oc[1] * dark * s;
          b = b * (1 - s) + oc[2] * dark * s;
        }
        // Berge: Fels nach oben, Schnee auf den Gipfeln
        const h = height[i];
        if (h > 0.12) {
          const rock = Math.min(1, (h - 0.12) / 0.16) * 0.75;
          r = r * (1 - rock) + 146 * rock; g = g * (1 - rock) + 138 * rock; b = b * (1 - rock) + 126 * rock;
          if (h > 0.36) {
            const snow = Math.min(1, (h - 0.36) / 0.06);
            r = r * (1 - snow) + 245 * snow; g = g * (1 - snow) + 245 * snow; b = b * (1 - snow) + 248 * snow;
          }
        }
        const w = water[i];
        if (w > 0) {
          // Wasser: dunkler zur Mitte, helles Ufer
          const depth = Math.min(1, w / 0.03);
          r = 70 - depth * 22; g = 140 - depth * 30; b = 170 - depth * 20;
        } else if (w > -0.008) {
          r = r * 0.85 + 230 * 0.15; g = g * 0.85 + 215 * 0.15; b = b * 0.85 + 170 * 0.15;
        }
      }
      if (d === 1 || d === 2) {
        const k = d === 1 ? 0.92 : 0.38; // weiche Kante der Grenzlinie (weniger Treppen)
        r = r * (1 - k) + INK[0] * k; g = g * (1 - k) + INK[1] * k; b = b * (1 - k) + INK[2] * k;
      }
      const gr = 0.94 + (grain[i] / 255) * 0.08; // Papier-Körnung
      const o = i * 4;
      data[o] = Math.min(255, r * gr);
      data[o + 1] = Math.min(255, g * gr);
      data[o + 2] = Math.min(255, b * gr);
      data[o + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    texture.needsUpdate = true;
  }

  // --- 4) Leucht-Maske für das ausgewählte Gebiet -------------------------------------
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = GLOW_RES;
  const gctx = glowCanvas.getContext('2d');
  const glowImage = gctx.createImageData(GLOW_RES, GLOW_RES);
  const glowTexture = new THREE.CanvasTexture(glowCanvas);
  const step = R / GLOW_RES;

  /** Gebiet hervorheben (null = keins). Rand hell, Fläche leicht. */
  function setSelected(id) {
    const data = glowImage.data;
    for (let y = 0; y < GLOW_RES; y++) {
      for (let x = 0; x < GLOW_RES; x++) {
        const i = Math.floor((y + 0.5) * step) * R + Math.floor((x + 0.5) * step);
        const o = (y * GLOW_RES + x) * 4;
        const inside = id !== null && pixId[i] === id;
        const value = inside ? (dist[i] <= BAND + 1 ? 255 : 90) : 0;
        data[o] = data[o + 1] = data[o + 2] = value;
        data[o + 3] = 255;
      }
    }
    gctx.putImageData(glowImage, 0, 0);
    glowTexture.needsUpdate = true;
  }

  /** Welches Gebiet liegt an (u, v)? (pixelgenau wie die Textur) */
  function idAt(u, v) {
    const x = Math.floor((u + 1) / 2 * R);
    const y = Math.floor((v + 1) / 2 * R);
    if (x < 0 || y < 0 || x >= R || y >= R) return null;
    return pixId[y * R + x];
  }

  setSelected(null);
  return { texture, glowTexture, paint, setSelected, idAt };
}
