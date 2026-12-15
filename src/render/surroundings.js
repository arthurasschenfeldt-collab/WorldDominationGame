/*
 * Umgebung rund um die Karte: „unerkundetes Land“ im Stil alter Strategie-/Entdeckerkarten.
 *
 *   - große, flache Fläche auf Kartenhöhe (die Karte endet bündig, kein Kasten-Rand)
 *   - gedämpftes Pergament mit Flecken und Körnung, feines Wabenraster
 *   - von Hand „skizzierte“ Berge, Wälder, Hügel, Wellen und Schiffe in Tinte
 *   - Windrose und Kartusche „Terra incognita“ als Kartenschmuck
 *   - weicher Nebelsaum direkt am Kartenrand, Dunst in der Ferne (scene.fog)
 *   - langsam ziehende Nebelschwaden über dem unerkundeten Land
 *
 * Alles liegt AUSSERHALB der Karte (Abstand ≥ 0) und nie höher als die Kartenoberfläche
 * → nichts verdeckt Gebiete, Grenzen, Forts oder Plaketten.
 * Werte in config.js → view.surroundings.
 */
import * as THREE from 'three';
import { mulberry32 } from '../game/rng.js';
import { CONFIG } from '../game/config.js';
import { BOARD_SIZE, TILE_TOP, HALF } from './layout3d.js';

const S = CONFIG.view.surroundings;
const RES = 2048;                       // Textur-Auflösung der Umgebung
const css = (hex, a = 1) => `rgba(${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}, ${a})`;

/** Weltkoordinate (x/z) → Canvas-Pixel. */
const toPx = (w) => (w / S.size + 0.5) * RES;
/** Abstand eines Weltpunkts zur Karte (0 = auf dem Rand, < 0 = auf der Karte). */
const outsideMap = (x, z) => Math.max(Math.abs(x), Math.abs(z)) - HALF;

// ---- Skizzen-Bausteine (Tinte) -----------------------------------------------

function mountain(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.lineTo(x - s * 0.15, y - s * 1.25);
  ctx.lineTo(x + s, y);
  ctx.stroke();
  // Schraffur auf der Schattenseite
  for (let k = 1; k <= 4; k++) {
    const t = k / 5;
    ctx.beginPath();
    ctx.moveTo(x - s * 0.15 + (s * 1.15) * t * 0.9, y - s * 1.25 * (1 - t));
    ctx.lineTo(x - s * 0.15 + (s * 1.15) * t * 0.9 - s * 0.18, y - s * 1.25 * (1 - t) + s * 0.35);
    ctx.stroke();
  }
}

function tree(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y - s, s * 0.7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.3);
  ctx.lineTo(x, y + s * 0.4);
  ctx.stroke();
}

function hill(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, s, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
}

function waves(ctx, x, y, s) {
  for (let r = 0; r < 2; r++) {
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      const px = x - s + k * (s * 0.66);
      if (k === 0) ctx.moveTo(px, y + r * s * 0.5);
      else ctx.quadraticCurveTo(px - s * 0.33, y + r * s * 0.5 - s * 0.35, px, y + r * s * 0.5);
    }
    ctx.stroke();
  }
}

function ship(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.quadraticCurveTo(x, y + s * 0.6, x + s, y);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - s * 1.3);
  ctx.lineTo(x + s * 0.7, y - s * 0.4);
  ctx.closePath();
  ctx.stroke();
}

/** Windrose mit 16 Strahlen und Himmelsrichtungen. */
function compassRose(ctx, x, y, r, inkCss) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineWidth = 2;
  ctx.strokeStyle = inkCss;
  for (const rr of [r * 1.05, r * 0.98, r * 0.42]) {
    ctx.beginPath();
    ctx.arc(0, 0, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const len = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.7 : r * 0.5;
    const w = i % 4 === 0 ? r * 0.12 : r * 0.07;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.lineTo(Math.cos(a + Math.PI / 2) * w, Math.sin(a + Math.PI / 2) * w);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = i % 4 === 0 ? inkCss : 'rgba(255, 248, 230, 0.55)';
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = inkCss;
  ctx.font = `bold ${Math.round(r * 0.32)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ['N', 'O', 'S', 'W'].forEach((t, i) => {
    const a = (i / 4) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(t, Math.cos(a) * r * 1.28, Math.sin(a) * r * 1.28);
  });
  ctx.restore();
}

/** Kartusche (verzierter Schriftrahmen). */
function cartouche(ctx, x, y, w, h, text, inkCss) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(244, 232, 204, 0.85)';
  ctx.strokeStyle = inkCss;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + h * 0.4, -h / 2);
  ctx.lineTo(w / 2 - h * 0.4, -h / 2);
  ctx.quadraticCurveTo(w / 2, -h / 2, w / 2 + h * 0.15, 0);
  ctx.quadraticCurveTo(w / 2, h / 2, w / 2 - h * 0.4, h / 2);
  ctx.lineTo(-w / 2 + h * 0.4, h / 2);
  ctx.quadraticCurveTo(-w / 2, h / 2, -w / 2 - h * 0.15, 0);
  ctx.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + h * 0.4, -h / 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-w / 2 + h * 0.3, -h / 2 + 8, w - h * 0.6, h - 16);
  ctx.fillStyle = inkCss;
  ctx.font = `italic ${Math.round(h * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 2);
  ctx.restore();
}

/** Bemalte Umgebungstextur. */
function paintGround() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = RES;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(2024);
  const ink = (a) => css(S.ink, a);

  // Pergament-Grund mit Flecken und Körnung
  ctx.fillStyle = css(S.paper);
  ctx.fillRect(0, 0, RES, RES);
  for (let k = 0; k < 260; k++) {
    const x = rng() * RES;
    const y = rng() * RES;
    const r = 40 + rng() * 220;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rng() < 0.55;
    g.addColorStop(0, dark ? 'rgba(120, 90, 50, 0.07)' : 'rgba(255, 248, 225, 0.08)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let k = 0; k < 14000; k++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(90, 65, 35, 0.06)' : 'rgba(255, 250, 235, 0.07)';
    ctx.fillRect(rng() * RES, rng() * RES, 2, 2);
  }

  // Feines Wabenraster
  const hex = 34;
  ctx.strokeStyle = ink(0.07);
  ctx.lineWidth = 1;
  for (let row = 0; row * hex * 1.5 < RES + hex; row++) {
    for (let col = 0; col * hex * Math.sqrt(3) < RES + hex; col++) {
      const cx = col * hex * Math.sqrt(3) + (row % 2) * hex * Math.sqrt(3) / 2;
      const cy = row * hex * 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI / 6 + (i / 6) * Math.PI * 2;
        const px = cx + Math.cos(a) * hex;
        const py = cy + Math.sin(a) * hex;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  // Skizzierte Landschaft (nur außerhalb der Karte, mit Abstand)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pxPerUnit = RES / S.size;
  const free = (px, py, margin) => outsideMap((px / RES - 0.5) * S.size, (py / RES - 0.5) * S.size) > margin;
  for (let k = 0; k < 620; k++) {
    const x = rng() * RES;
    const y = rng() * RES;
    if (!free(x, y, 0.9)) continue;
    const roll = rng();
    ctx.strokeStyle = ink(0.28 + rng() * 0.16);   // zarte Tinte, ruhiger Hintergrund
    ctx.lineWidth = 1.2 + rng() * 0.5;
    if (roll < 0.28) {
      // Gebirgszug: mehrere Gipfel nebeneinander
      const n = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) mountain(ctx, x + i * 13 + rng() * 4, y + rng() * 4, 8 + rng() * 6);
    } else if (roll < 0.55) {
      const n = 3 + Math.floor(rng() * 4);
      for (let i = 0; i < n; i++) tree(ctx, x + (rng() - 0.5) * 32, y + (rng() - 0.5) * 20, 3.5 + rng() * 2.5);
    } else if (roll < 0.72) {
      hill(ctx, x, y, 10 + rng() * 8);
      hill(ctx, x + 16, y + 3, 7 + rng() * 6);
    } else if (roll < 0.92) {
      waves(ctx, x, y, 9 + rng() * 5);
    } else if (roll < 0.95) {
      ship(ctx, x, y, 9 + rng() * 4);
    }
  }

  // Kartenschmuck: Windrose (Südwesten) und Kartusche (Norden)
  compassRose(ctx, toPx(-HALF - 2.6), toPx(HALF + 2.4), pxPerUnit * 1.35, ink(0.75));
  cartouche(ctx, toPx(0), toPx(-HALF - 1.6), pxPerUnit * 4.2, pxPerUnit * 0.75, 'Terra incognita', ink(0.85));

  // Weicher Nebelsaum direkt am Kartenrand (wie die Wolkenkante zum Unerforschten)
  const mist = pxPerUnit * S.edgeMist;
  const edgePx = toPx(HALF);
  const startPx = toPx(-HALF);
  for (let k = 0; k < 420; k++) {
    const side = k % 4;
    const t = startPx - mist + rng() * (edgePx - startPx + mist * 2);
    const out = rng() * mist * 0.9 + mist * 0.35;
    const [x, y] = side === 0 ? [t, startPx - out] : side === 1 ? [t, edgePx + out] : side === 2 ? [startPx - out, t] : [edgePx + out, t];
    const r = mist * (0.35 + rng() * 0.45);
    if (!free(x, y, 0) || outsideMap((x / RES - 0.5) * S.size, (y / RES - 0.5) * S.size) * pxPerUnit < r * 0.6) continue;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(250, 244, 230, 0.38)');
    g.addColorStop(1, 'rgba(250, 244, 230, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Feine Tuschelinie, die die Karte umrahmt
  ctx.strokeStyle = ink(0.8);
  ctx.lineWidth = 3;
  ctx.strokeRect(startPx - 3, startPx - 3, edgePx - startPx + 6, edgePx - startPx + 6);

  // Nach außen in den Dunst übergehen
  const g = ctx.createRadialGradient(RES / 2, RES / 2, RES * 0.3, RES / 2, RES / 2, RES * 0.5);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, css(S.haze, 1));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, RES, RES);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Kachelbare, weiche Nebelschwaden (weiß mit Alpha). */
function mistTexture() {
  const N = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(77);
  for (let k = 0; k < 26; k++) {
    const x = rng() * N;
    const y = rng() * N;
    const r = 50 + rng() * 110;
    for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N], [N, N], [-N, -N], [N, -N], [-N, N]]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, 'rgba(255, 252, 244, 0.5)');
      g.addColorStop(1, 'rgba(255, 252, 244, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

/** Maske für die Nebelschwaden: über der Karte (plus Saum) unsichtbar. */
function mistMask() {
  const N = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, N, N);
  const px = (w) => (w / S.size + 0.5) * N;
  const fade = (S.edgeMist + 0.9) / S.size * N;
  // Karte + Sicherheitsabstand schwarz, weich auslaufend
  for (let k = 12; k >= 0; k--) {
    const grow = (k / 12) * fade;
    ctx.fillStyle = `rgba(0, 0, 0, ${1 - k / 13})`;
    const a = px(-HALF - 0.25) - grow;
    const b = px(HALF + 0.25) + grow;
    ctx.fillRect(a, a, b - a, b - a);
  }
  return new THREE.CanvasTexture(canvas);
}

/**
 * Baut die Umgebung.
 * @param {THREE.Scene} scene  bekommt zusätzlich den Ferndunst (scene.fog)
 */
export function createSurroundings(scene) {
  const group = new THREE.Group();
  group.name = 'surroundings';

  // Bemalte Fläche (knapp unter der Kartenoberfläche → die Karte liegt bündig darauf)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(S.size, S.size).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: paintGround(), roughness: 1, metalness: 0 }),
  );
  ground.position.y = TILE_TOP - 0.004;
  ground.receiveShadow = true;
  group.add(ground);

  // Endlose Dunstfläche bis zum Horizont
  const far = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: S.haze }),
  );
  far.position.y = TILE_TOP - 0.02;
  group.add(far);

  // Ziehende Nebelschwaden (nur über dem unerkundeten Land)
  const mistTex = mistTexture();
  const mist = new THREE.Mesh(
    new THREE.PlaneGeometry(S.size, S.size).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: mistTex, alphaMap: mistMask(), transparent: true, opacity: 0.75, depthWrite: false,
    }),
  );
  mist.position.y = TILE_TOP - 0.001; // nie höher als die Karte
  mist.renderOrder = 1;
  group.add(mist);

  for (const m of [ground, far, mist]) m.raycast = () => {};

  // Ferndunst: Karte bleibt klar, die Umgebung verblasst zum Horizont
  scene.fog = new THREE.Fog(S.haze, S.fogNear, S.fogFar);

  function update(t) {
    mistTex.offset.set(t * S.cloudDrift, t * S.cloudDrift * 0.6);
  }

  return { group, update, mapSize: BOARD_SIZE };
}
