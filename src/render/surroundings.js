/*
 * Umgebung rund um die Karte: eine kleine, gealterte Papierkarte im warmen Goldbraun
 * (Stil historischer Seekarten), die auf einem endlosen, sanft ziehenden Wolkenmeer schwimmt.
 *
 *   - Papierbogen etwas größer als das Spielbrett, mit unregelmäßig gerissenem, angebranntem
 *     Rand – außerhalb davon ist er durchsichtig und geht weich in die Wolken über
 *   - Flecken, Körnung, dunklere Ränder; zarte Tuscheskizzen (Berge, Wälder, Wellen) – kein Wabenraster
 *   - Kartenschmuck aus config.view.surroundings.ornaments: Windrosen mit Kurslinien,
 *     Segelschiffe, Anker, Maßstab
 *   - am Kartenrand nur eine scharfe Tuschelinie und ein feiner Schatten
 *   - Wolkenmeer in zwei Schichten unterhalb der Karte, Dunst in der Ferne (scene.fog)
 *
 * Alles liegt AUSSERHALB der Karte und nie höher als die Kartenoberfläche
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
    ctx.fillStyle = i % 4 === 0 ? css(S.gold, 0.95) : i % 2 === 0 ? inkCss : css(S.sail, 0.85);
    ctx.fill();
    ctx.stroke();
  }
  // Gradstriche auf dem Außenring
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const len = i % 4 === 0 ? r * 0.08 : r * 0.04;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05);
    ctx.lineTo(Math.cos(a) * (r * 1.05 - len), Math.sin(a) * (r * 1.05 - len));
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

/** Segelschiff (Galeone) mit hellen Segeln, Wimpel und Bugwellen. u = Grundmaß in Pixeln. */
function galleon(ctx, x, y, u, flip, inkCss) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.strokeStyle = inkCss;
  ctx.lineWidth = Math.max(1.2, u * 0.045);
  // Rumpf mit erhöhtem Heck
  ctx.beginPath();
  ctx.moveTo(-1.05 * u, -0.25 * u);
  ctx.lineTo(-0.75 * u, -0.25 * u);
  ctx.lineTo(-0.7 * u, -0.05 * u);
  ctx.lineTo(0.9 * u, -0.05 * u);
  ctx.quadraticCurveTo(0.85 * u, 0.35 * u, 0.2 * u, 0.38 * u);
  ctx.lineTo(-0.7 * u, 0.38 * u);
  ctx.quadraticCurveTo(-1.0 * u, 0.3 * u, -1.05 * u, -0.25 * u);
  ctx.closePath();
  ctx.fillStyle = 'rgba(60, 36, 18, 0.85)';
  ctx.fill();
  ctx.stroke();
  // Plankenlinien
  ctx.lineWidth = Math.max(0.8, u * 0.02);
  ctx.strokeStyle = 'rgba(214, 190, 140, 0.5)';
  for (const yy of [0.1, 0.22]) {
    ctx.beginPath();
    ctx.moveTo(-0.85 * u, yy * u);
    ctx.lineTo(0.7 * u, yy * u);
    ctx.stroke();
  }
  ctx.strokeStyle = inkCss;
  ctx.lineWidth = Math.max(1.2, u * 0.04);
  // Masten, Bugspriet
  const masts = [[-0.45, 1.15], [0.1, 1.45], [0.6, 1.0]];
  for (const [mx, h] of masts) {
    ctx.beginPath();
    ctx.moveTo(mx * u, -0.05 * u);
    ctx.lineTo(mx * u, -h * u);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0.85 * u, -0.08 * u);
  ctx.lineTo(1.35 * u, -0.45 * u);
  ctx.stroke();
  // Geblähte Segel (zwei Etagen je Mast)
  ctx.fillStyle = css(S.sail, 0.95);
  for (const [mx, h] of masts) {
    for (const [top, bot, half] of [[h * 0.95, h * 0.55, 0.26], [h * 0.5, h * 0.15, 0.32]]) {
      ctx.beginPath();
      ctx.moveTo((mx - half) * u, -top * u);
      ctx.lineTo((mx + half) * u, -top * u);
      ctx.quadraticCurveTo((mx + half + 0.12) * u, -((top + bot) / 2) * u, (mx + half) * u, -bot * u);
      ctx.lineTo((mx - half) * u, -bot * u);
      ctx.quadraticCurveTo((mx - half + 0.12) * u, -((top + bot) / 2) * u, (mx - half) * u, -top * u);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  // Wimpel am Hauptmast
  ctx.beginPath();
  ctx.moveTo(0.1 * u, -1.45 * u);
  ctx.quadraticCurveTo(-0.15 * u, -1.5 * u, -0.4 * u, -1.38 * u);
  ctx.lineTo(0.1 * u, -1.33 * u);
  ctx.closePath();
  ctx.fillStyle = css(S.gold, 0.9);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  // Bugwellen unter dem Schiff
  ctx.save();
  ctx.strokeStyle = inkCss;
  ctx.lineWidth = Math.max(1, u * 0.03);
  waves(ctx, x - 0.3 * u, y + 0.55 * u, 0.5 * u);
  waves(ctx, x + 0.7 * u, y + 0.62 * u, 0.35 * u);
  ctx.restore();
}

/** Anker mit Ring, Stock, gebogenen Armen und Tau. */
function anchor(ctx, x, y, u, inkCss) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = inkCss;
  ctx.fillStyle = inkCss;
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.5, u * 0.09);
  ctx.beginPath();
  ctx.arc(0, -1.0 * u, 0.16 * u, 0, Math.PI * 2);             // Ring
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -0.84 * u);
  ctx.lineTo(0, 0.85 * u);                                       // Schaft
  ctx.moveTo(-0.42 * u, -0.62 * u);
  ctx.lineTo(0.42 * u, -0.62 * u);                               // Stock
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0.25 * u, 0.62 * u, Math.PI * 0.12, Math.PI * 0.88); // Arme
  ctx.stroke();
  for (const sx of [-1, 1]) {                                    // Flunken
    const ax = sx * 0.6 * u;
    const ay = 0.42 * u;
    ctx.beginPath();
    ctx.moveTo(ax, ay - 0.2 * u);
    ctx.lineTo(ax - sx * 0.05 * u, ay + 0.08 * u);
    ctx.lineTo(ax + sx * 0.18 * u, ay - 0.05 * u);
    ctx.closePath();
    ctx.fill();
  }
  // Tau, locker um den Schaft geschlungen
  ctx.lineWidth = Math.max(1, u * 0.04);
  ctx.beginPath();
  ctx.moveTo(0.16 * u, -1.0 * u);
  ctx.bezierCurveTo(0.6 * u, -0.6 * u, -0.5 * u, -0.3 * u, 0.1 * u, 0.0);
  ctx.bezierCurveTo(0.5 * u, 0.2 * u, -0.3 * u, 0.45 * u, 0.35 * u, 0.6 * u);
  ctx.stroke();
  ctx.restore();
}

/** Maßstab mit abwechselnd gefüllten Feldern. w = Länge in Pixeln. */
function scaleBar(ctx, x, y, w, inkCss) {
  ctx.save();
  ctx.translate(x - w / 2, y);
  const h = w * 0.035;
  const n = 6;
  ctx.strokeStyle = inkCss;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i % 2 ? css(S.sail, 0.9) : inkCss;
    ctx.fillRect((i * w) / n, 0, w / n, h);
  }
  ctx.strokeRect(0, 0, w, h);
  ctx.fillStyle = inkCss;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `${Math.round(h * 1.6)}px Georgia, serif`;
  ['0', '10', '20', '30'].forEach((t, i) => ctx.fillText(t, (i * w) / 3, h * 1.5));
  ctx.font = `italic ${Math.round(h * 1.8)}px Georgia, serif`;
  ctx.textBaseline = 'bottom';
  ctx.fillText('Meilen', w / 2, -h * 0.5);
  ctx.restore();
}

/** Feine Kurslinien (Rhumbenlinien) von einer Windrose aus – wie auf alten Portolankarten. */
function rhumbLines(ctx, x, y, inkCss) {
  ctx.save();
  ctx.strokeStyle = inkCss;
  ctx.lineWidth = 1;
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * RES * 1.5, y + Math.sin(a) * RES * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** Bemalte Umgebungstextur. */
function paintGround() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = RES;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(2024);
  const ink = (a) => css(S.ink, a);

  // Gerissener Umriss des Papierbogens (unregelmäßig, nach innen eingerissen)
  const half = S.size / 2;
  const sheet = new Path2D();
  const step = 0.06;                        // Abstand der Umrisspunkte (3D-Einheiten)
  const side = S.size - 2 * 0.05;
  // Rand-Verlauf: sanfte Wellen (Sinus) + feines Ausfransen + vereinzelte weiche Einbuchtungen
  const ph = [rng() * 6.3, rng() * 6.3, rng() * 6.3];
  const notches = Array.from({ length: 9 }, () => ({ at: rng() * 4 * side, w: 0.25 + rng() * 0.35, d: 0.2 + rng() * 0.3 }));
  let first = true;
  for (let k = 0; k < 4; k++) {
    for (let d = 0; d < side; d += step) {
      const pos = k * side + d; // Weg entlang des Umrisses
      let inset = S.tear * (0.45 + 0.25 * Math.sin(pos * 1.7 + ph[0]) + 0.15 * Math.sin(pos * 4.3 + ph[1])
        + 0.08 * Math.sin(pos * 11 + ph[2])) + (rng() - 0.5) * 0.05;
      for (const n of notches) inset += n.d * Math.exp(-(((pos - n.at) / n.w) ** 2));
      inset = Math.max(0.03, inset);
      const t = -half + 0.05 + d;
      const [x, z] = [[t, -half + inset], [half - inset, t], [-t, half - inset], [-half + inset, -t]][k];
      if (first) { sheet.moveTo(toPx(x), toPx(z)); first = false; } else sheet.lineTo(toPx(x), toPx(z));
    }
  }
  sheet.closePath();

  ctx.save();
  ctx.clip(sheet);
  // Grundton: warmes Gold in der Mitte, zum Rand hin Orangebraun
  const base = ctx.createRadialGradient(RES / 2, RES / 2, RES * 0.2, RES / 2, RES / 2, RES * 0.72);
  base.addColorStop(0, css(S.paper));
  base.addColorStop(1, css(S.paperEdge));
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, RES, RES);
  // Flecken (Wasser-/Alterungsflecken) und Körnung
  for (let k = 0; k < 220; k++) {
    const x = rng() * RES;
    const y = rng() * RES;
    const r = 30 + rng() * 190;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = rng() < 0.6;
    g.addColorStop(0, dark ? 'rgba(110, 58, 18, 0.13)' : 'rgba(255, 226, 160, 0.12)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let k = 0; k < 16000; k++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(90, 50, 16, 0.09)' : 'rgba(255, 232, 180, 0.07)';
    ctx.fillRect(rng() * RES, rng() * RES, 2, 2);
  }
  // Angebrannter Rand: dunkler, weicher Saum entlang des Umrisses (nach innen)
  ctx.save();
  ctx.strokeStyle = css(S.burn, 0.9);
  ctx.shadowColor = css(S.burn, 1);
  for (const [w, blur] of [[RES * 0.05, RES * 0.03], [RES * 0.016, RES * 0.008]]) {
    ctx.lineWidth = w;
    ctx.shadowBlur = blur;
    ctx.stroke(sheet);
  }
  ctx.restore();

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pxPerUnit = RES / S.size;
  const ornaments = S.ornaments.map((o) => ({ ...o, px: toPx(o.x), py: toPx(o.z) }));

  // Kurslinien zuerst (liegen ganz unten)
  for (const o of ornaments) if (o.type === 'rose' && o.rhumb) rhumbLines(ctx, o.px, o.py, ink(0.11));

  // Zarte Landschafts-Skizzen (außerhalb der Karte, nicht unter Kartenschmuck)
  const free = (px, py, margin) => outsideMap((px / RES - 0.5) * S.size, (py / RES - 0.5) * S.size) > margin;
  const nearOrnament = (px, py) => ornaments.some((o) => {
    const reach = (o.r ?? o.s ?? (o.w ? o.w / 2 : 1)) * pxPerUnit * 1.9;
    return Math.hypot(px - o.px, py - o.py) < reach;
  });
  const K = pxPerUnit / 44 * 0.7; // Skizzen-Größe in 3D-Einheiten gleich halten (Bezug: früherer Maßstab)
  for (let k = 0; k < S.sketchCount; k++) {
    const x = rng() * RES;
    const y = rng() * RES;
    if (!free(x, y, 0.6) || nearOrnament(x, y) || !ctx.isPointInPath(sheet, x, y)) continue;
    const roll = rng();
    ctx.strokeStyle = ink(0.3 + rng() * 0.15);
    ctx.lineWidth = (1.2 + rng() * 0.5) * K * 0.55;
    if (roll < 0.3) {
      const n = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) mountain(ctx, x + (i * 13 + rng() * 4) * K, y + rng() * 4 * K, (8 + rng() * 6) * K);
    } else if (roll < 0.55) {
      const n = 3 + Math.floor(rng() * 4);
      for (let i = 0; i < n; i++) tree(ctx, x + (rng() - 0.5) * 32 * K, y + (rng() - 0.5) * 20 * K, (3.5 + rng() * 2.5) * K);
    } else if (roll < 0.72) {
      hill(ctx, x, y, (10 + rng() * 8) * K);
      hill(ctx, x + 16 * K, y + 3 * K, (7 + rng() * 6) * K);
    } else {
      waves(ctx, x, y, (9 + rng() * 5) * K);
    }
  }

  // Kartenschmuck (Positionen aus config.view.surroundings.ornaments)
  for (const o of ornaments) {
    if (o.type === 'rose') compassRose(ctx, o.px, o.py, pxPerUnit * o.r, ink(0.8));
    else if (o.type === 'ship') galleon(ctx, o.px, o.py, pxPerUnit * o.s, o.flip, ink(0.85));
    else if (o.type === 'anchor') anchor(ctx, o.px, o.py, pxPerUnit * o.s, ink(0.8));
    else if (o.type === 'scale') scaleBar(ctx, o.px, o.py, pxPerUnit * o.w, ink(0.85));
  }

  // Kartenrand: feiner Schatten nach außen + scharfe Tuschelinie genau auf der Kante
  const startPx = toPx(-HALF);
  const edgePx = toPx(HALF);
  // Weicher Schatten, der der Kartenform folgt (auch an den Ecken – kein überstehender Streifen).
  // Das Rechteck selbst liegt unter der Karte und ist unsichtbar; sichtbar ist nur sein Schatten.
  ctx.save();
  ctx.shadowColor = 'rgba(25, 14, 6, 0.6)';
  ctx.shadowBlur = pxPerUnit * S.edgeShadow;
  ctx.fillStyle = ink(1);
  ctx.fillRect(startPx, startPx, edgePx - startPx, edgePx - startPx);
  ctx.restore();
  ctx.strokeStyle = ink(0.95);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(startPx, startPx, edgePx - startPx, edgePx - startPx);

  ctx.restore(); // Ende des Papier-Ausschnitts – außerhalb bleibt alles durchsichtig

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Kachelbare Wolkentextur: weiche, helle Wolkenballen mit kühler Schattierung.
 * @param {boolean} transparentBg true = nur Wolkenballen (für die obere, ziehende Schicht)
 */
function cloudTexture(seed, transparentBg) {
  const N = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);
  if (!transparentBg) {
    ctx.fillStyle = css(S.cloudBase);
    ctx.fillRect(0, 0, N, N);
  }
  const blob = (x, y, r, color, a) => {
    for (const [ox, oy] of [[0, 0], [N, 0], [-N, 0], [0, N], [0, -N], [N, N], [-N, -N], [N, -N], [-N, N]]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, css(color, a));
      g.addColorStop(1, css(color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  };
  // Wolkenhaufen: Schatten etwas versetzt darunter, helle Kuppen darüber
  for (let k = 0; k < (transparentBg ? 18 : 42); k++) {
    const x = rng() * N;
    const y = rng() * N;
    const r = 40 + rng() * 80;
    blob(x + r * 0.18, y + r * 0.28, r * 1.15, S.cloudShade, transparentBg ? 0.35 : 0.75);
    for (let i = 0; i < 4; i++) {
      blob(x + (rng() - 0.5) * r, y + (rng() - 0.5) * r * 0.6, r * (0.45 + rng() * 0.4), S.cloudLight, transparentBg ? 0.55 : 0.8);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Weicher Schatten des Papierbogens auf den Wolken (lässt die Karte „schweben“). */
function shadowTexture() {
  const N = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(N / 2, N / 2, N * 0.25, N / 2, N / 2, N * 0.5);
  g.addColorStop(0, 'rgba(60, 70, 90, 0.4)');
  g.addColorStop(1, 'rgba(60, 70, 90, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, N, N);
  return new THREE.CanvasTexture(canvas);
}

/**
 * Baut die Umgebung.
 * @param {THREE.Scene} scene  bekommt zusätzlich den Ferndunst (scene.fog)
 */
export function createSurroundings(scene) {
  const group = new THREE.Group();
  group.name = 'surroundings';

  // Papierbogen (knapp unter der Kartenoberfläche → die Karte liegt bündig darauf).
  // Außerhalb des gerissenen Umrisses durchsichtig → darunter erscheinen die Wolken.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(S.size, S.size).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: paintGround(), roughness: 1, metalness: 0, transparent: true, alphaTest: 0.02 }),
  );
  ground.position.y = TILE_TOP - 0.0015;
  ground.receiveShadow = true;
  group.add(ground);

  // Schatten des Bogens auf dem Wolkenmeer
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(S.size * 1.5, S.size * 1.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }),
  );
  shadow.position.y = S.cloudDepth + 0.02;
  group.add(shadow);

  // Endloses Wolkenmeer (untere, dichte Schicht) …
  const seaTex = cloudTexture(31, false);
  seaTex.repeat.set(S.cloudSpan / S.cloudTile, S.cloudSpan / S.cloudTile);
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(S.cloudSpan, S.cloudSpan).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: seaTex }),
  );
  sea.position.y = S.cloudDepth;
  group.add(sea);

  // … und eine lockere, schneller ziehende Schicht darüber (Tiefe)
  const puffTex = cloudTexture(57, true);
  puffTex.repeat.set(S.cloudSpan / (S.cloudTile * 0.8), S.cloudSpan / (S.cloudTile * 0.8));
  const puffs = new THREE.Mesh(
    new THREE.PlaneGeometry(S.cloudSpan, S.cloudSpan).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0.85 }),
  );
  puffs.position.y = S.cloudDepth * 0.45;
  group.add(puffs);

  for (const m of [ground, shadow, sea, puffs]) m.raycast = () => {};

  // Ferndunst in Wolkenfarbe: das Meer verschwimmt am Horizont mit dem Himmel
  scene.fog = new THREE.Fog(S.cloudBase, S.fogNear, S.fogFar);

  function update(t) {
    seaTex.offset.set(t * S.cloudDrift, t * S.cloudDrift * 0.4);
    puffTex.offset.set(t * S.cloudDrift * 2.2, t * S.cloudDrift * 0.9);
  }

  /** Früher für die Kartusche nötig; die Umgebung hat keine Schrift mehr (leere Schnittstelle). */
  function setTextAngle() {}

  return { group, update, setTextAngle, mapSize: BOARD_SIZE };
}
