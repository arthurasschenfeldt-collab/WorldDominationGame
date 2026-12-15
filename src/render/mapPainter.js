/*
 * Malt die Gebietskarte als Textur – im Stil einer historischen Pergament-Landkarte:
 *   - gealtertes Pergament (Flecken, Körnung, dunklere Ränder)
 *   - Gebiete in gedeckter Besitzfarbe, kräftiges dunkleres Band an der Grenze,
 *     neutrale Gebiete pergamentfarben
 *   - dunkle, tuschige Grenzlinien
 *   - Höhenlinien und Schraffur an den Bergen, Fels-/Schneetöne nach Höhe
 *   - Flüsse und Küste mit Uferlinie und parallelen „Wellenlinien“ im Land
 *   - Gebietsnamen in Kursivschrift
 *
 * Teure Schritte (Pixel → Gebiet, Grenzabstand, Höhen, Flecken) laufen nur einmal.
 * Bei Besitzwechsel wird nur neu eingefärbt (paint).
 * Zusätzlich: eine Leucht-Maske für das ausgewählte Gebiet (setSelected).
 */
import * as THREE from 'three';
import { mulberry32 } from '../game/rng.js';
import { CIV_COLORS } from './palette.js';
import { terrainColor } from './biomes.js';
import { waterDepth } from './water.js';
import { mapLabels, LABEL_TEX_RES } from './mapLabels.js';

const BAND = 7;                        // Breite des Grenzbands in Pixeln
const OWNER_STRENGTH = 0.78;           // Anteil der Besitzfarbe an der Gebietsfläche
const INK = [40, 28, 20];              // Tuschefarbe der Grenzlinien
const PARCHMENT = [226, 206, 164];     // Grundton des Pergaments
const WATER = [128, 162, 160];         // altes Karten-Blaugrün
const GLOW_RES = 256;                  // Auflösung der Auswahl-Maske
const CONTOUR_STEP = 0.055;            // Abstand der Höhenlinien (3D-Einheiten)

const toRgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Weiches Wert-Rauschen (für Pergament-Flecken), Ergebnis 0..1 je Pixel. */
function stainNoise(R, seed) {
  const rng = mulberry32(seed);
  const out = new Float32Array(R * R);
  for (const [cells, weight] of [[6, 0.5], [18, 0.3], [70, 0.2]]) {
    const g = new Float32Array((cells + 1) * (cells + 1)).map(() => rng());
    for (let y = 0; y < R; y++) {
      const gy = (y / R) * cells;
      const y0 = Math.floor(gy);
      let fy = gy - y0;
      fy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < R; x++) {
        const gx = (x / R) * cells;
        const x0 = Math.floor(gx);
        let fx = gx - x0;
        fx = fx * fx * (3 - 2 * fx);
        const W = cells + 1;
        const a = g[y0 * W + x0];
        const b = g[y0 * W + x0 + 1];
        const c = g[(y0 + 1) * W + x0];
        const d = g[(y0 + 1) * W + x0 + 1];
        out[y * R + x] += weight * ((a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy);
      }
    }
  }
  return out;
}

/** Kleine Krone als Kartensymbol über Hauptstadt-Namen (Tinte mit Goldfüllung). */
function drawCrown(ctx, x, y, s) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - s, y + s * 0.5);
  ctx.lineTo(x - s, y - s * 0.2);
  ctx.lineTo(x - s * 0.5, y + s * 0.15);
  ctx.lineTo(x, y - s * 0.55);
  ctx.lineTo(x + s * 0.5, y + s * 0.15);
  ctx.lineTo(x + s, y - s * 0.2);
  ctx.lineTo(x + s, y + s * 0.5);
  ctx.closePath();
  ctx.fillStyle = 'rgba(214, 170, 70, 0.95)';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(48, 32, 20, 0.9)';
  ctx.stroke();
  ctx.restore();
}

/**
 * @param {{locate:(u,v)=>number}} gen    Ergebnis von generateMap()
 * @param {{territories:Array}} mapData   state.map
 * @param {number} resolution             Texturgröße in Pixeln
 * @param {{heightAt:(u,v)=>number}} terrain Höhenprofil
 */
export function createMapPainter(gen, mapData, resolution, terrain) {
  const R = resolution;
  const P = R * R;
  const uvOf = (i) => (i + 0.5) / R * 2 - 1;

  // --- 1) Pixel → Gebiet, Wasser, Höhe, Körnung (einmalig) --------------------------
  const pixId = new Int16Array(P);
  const water = new Float32Array(P);
  const height = new Float32Array(P);
  const grain = new Uint8Array(P);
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
  const stain = stainNoise(R, 777);

  // --- 2) Abstand zur nächsten Grenze in Pixeln (Breitensuche, gedeckelt) ------------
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

  // --- 2b) Kartografische Linien (einmalig): Höhenlinien, Schraffur, Uferlinien -----
  // Wert = Abdunklung 0..1
  const lines = new Float32Array(P);
  const pxPerUnit = R / 7; // Pixel pro 3D-Einheit
  for (let y = 1; y < R - 1; y++) {
    for (let x = 1; x < R - 1; x++) {
      const i = y * R + x;
      const h = height[i];
      let dark = 0;
      if (h > 0.03) {
        // Höhenlinie: Stufenwechsel zum rechten/unteren Nachbarn
        const lv = Math.floor(h / CONTOUR_STEP);
        if (lv !== Math.floor(height[i + 1] / CONTOUR_STEP) || lv !== Math.floor(height[i + R] / CONTOUR_STEP)) dark = 0.45;
        // Schraffur auf der lichtabgewandten Seite (Licht von Nordwest)
        const shade = ((height[i + 1] - height[i - 1]) + (height[i + R] - height[i - R])) * pxPerUnit;
        if (shade > 0.12 && (x + y) % 5 === 0) dark = Math.max(dark, Math.min(0.55, shade * 0.9));
      }
      // Uferlinien: parallele Wellenlinien im Land entlang des Wassers
      const w = -water[i];
      if (w > 0 && w < 0.05) {
        for (const off of [0.012, 0.025, 0.038]) {
          if (Math.abs(w - off) < 0.0022) dark = Math.max(dark, 0.35 * (1 - off / 0.05));
        }
      }
      lines[i] = dark;
    }
  }

  // --- 3) Textur -------------------------------------------------------------------
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = R;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(R, R);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  // Landschaftston je Gebiet, mit Pergament vermischt (gedeckte Kartenfarben)
  const baseRgb = mapData.territories.map((t) => mix(PARCHMENT, toRgb(terrainColor(t).getHex()), 0.28));

  // Namen: Position und Größe einmal berechnen
  // (gleiche Daten wie für die Freihalte-Zonen in terrain/decorations/cities)
  const k = R / LABEL_TEX_RES;
  const labels = mapLabels(mapData).map((l) => ({
    ...l, x: (l.u + 1) / 2 * R, y: (l.v + 1) / 2 * R, size: Math.round(l.size * k),
  }));

  /**
   * Karte neu einfärben.
   * @param {Array<string|null>} owners Besitzer je Gebiets-id
   */
  function paint(owners) {
    const ownerRgb = owners.map((o) => (o ? toRgb(CIV_COLORS[o]) : null));
    // Kräftige, eindeutige Besitzfarbe (nur ein Hauch Pergament → historische Wirkung,
    // aber keine verwaschenen Zwischentöne). Neutral bleibt helles Pergament.
    const fills = baseRgb.map((base, id) => (ownerRgb[id] ? mix(base, ownerRgb[id], OWNER_STRENGTH) : base));
    const bands = baseRgb.map((base, id) => (ownerRgb[id] ? mix(ownerRgb[id], INK, 0.32) : mix(base, [138, 128, 112], 0.5)));
    const data = image.data;
    for (let i = 0; i < P; i++) {
      const id = pixId[i];
      const d = dist[i];
      let r;
      let g;
      let b;
      const f = fills[id];
      r = f[0]; g = f[1]; b = f[2];
      if (d <= BAND) {
        // Kräftiges Grenzband, nach innen auslaufend
        const k = (ownerRgb[id] ? 0.8 : 0.5) * (1 - Math.max(0, d - 1) / BAND);
        const c = bands[id];
        r += (c[0] - r) * k; g += (c[1] - g) * k; b += (c[2] - b) * k;
      }
      // Berge: Felston (sepia) nach oben, helle Schneekuppen
      const h = height[i];
      if (h > 0.12) {
        const rock = Math.min(1, (h - 0.12) / 0.18) * 0.6;
        r += (150 - r) * rock; g += (132 - g) * rock; b += (106 - b) * rock;
        if (h > 0.37) {
          const snow = Math.min(1, (h - 0.37) / 0.06);
          r += (244 - r) * snow; g += (238 - g) * snow; b += (226 - b) * snow;
        }
      }
      // Linien (Höhenlinien, Schraffur, Ufer)
      const ln = lines[i];
      if (ln > 0) { r *= 1 - ln * 0.55; g *= 1 - ln * 0.6; b *= 1 - ln * 0.65; }
      // Wasser mit dunkler Uferlinie
      const w = water[i];
      if (w > -0.003) {
        if (w < 0.003) { r = INK[0] + 40; g = INK[1] + 45; b = INK[2] + 50; }
        else {
          const depth = Math.min(1, w / 0.035);
          r = WATER[0] - depth * 30; g = WATER[1] - depth * 30; b = WATER[2] - depth * 22;
          if ((i % R + Math.floor(i / R) * 2) % 9 === 0) { r -= 10; g -= 10; b -= 8; } // feine Wellen
        }
      }
      // Grenzlinie (weich auslaufend)
      if (d <= 2) {
        const k = d === 0 ? 1 : d === 1 ? 0.9 : 0.35;
        r += (INK[0] - r) * k; g += (INK[1] - g) * k; b += (INK[2] - b) * k;
      }
      // Gealtertes Pergament: Flecken, Körnung, dunklere Kartenränder
      const x = i % R;
      const y = (i - x) / R;
      const edge = Math.min(x, y, R - 1 - x, R - 1 - y) / R;
      const age = (0.9 + stain[i] * 0.14) * (edge < 0.008 ? 0.9 + edge * 12 : 1) * (0.95 + (grain[i] / 255) * 0.07);
      const o = i * 4;
      data[o] = Math.min(255, r * age);
      data[o + 1] = Math.min(255, g * age * 0.985);
      data[o + 2] = Math.min(255, b * age * 0.95);
      data[o + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);

    // Gebietsnamen in Kursivschrift mit hellem Rand (wie handgezeichnet)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Schrift zur Blickrichtung der gespielten Zivilisation gedreht (setLabelAngle)
    for (const l of labels) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(labelAngle);
      ctx.font = `${l.capital ? 'bold ' : 'italic '}${l.size}px Georgia, "Times New Roman", serif`;
      const text = l.text;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(242, 228, 194, 0.85)';
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = 'rgba(48, 32, 20, 0.88)';
      ctx.fillText(text, 0, 0);
      if (l.capital) drawCrown(ctx, -ctx.measureText(text).width / 2 - l.size * 0.75, 0, l.size * 0.45);
      ctx.restore();
    }
    texture.needsUpdate = true;
    lastOwners = owners;
  }

  let labelAngle = Math.PI / 4;
  let lastOwners = null;
  /** Schriftwinkel setzen (aus labelAngleFor) und die Karte ggf. neu malen. */
  function setLabelAngle(angle) {
    if (angle === labelAngle) return;
    labelAngle = angle;
    if (lastOwners) paint(lastOwners);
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
  return { texture, glowTexture, paint, setLabelAngle, setSelected, idAt };
}
