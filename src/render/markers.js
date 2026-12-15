/*
 * Zeigt den Spielzustand auf der Karte an (je Gebiet am „Anker“):
 *
 *   Normales Gebiet, Truppen sichtbar, > 0  → 3D-Helm + Truppen-Plakette
 *   Normales Gebiet, Truppen sichtbar, = 0  → nichts (nur Besitzfarbe der Karte)
 *   Truppen NICHT sichtbar (Nebel)          → nichts (kein Helm, keine Zahl) – nur Besitzfarbe
 *   Fort                                    → Bastion + Wächter; Plakette „10 | +X“ (Grundstärke aus config) nur wenn sichtbar
 *   Ruhende Truppen (sichtbar)              → Mond-Medaillon „z z“ über dem Helm, Helm kippt schläfrig
 *
 * Plaketten im historischen Brettspiel-Stil: Besitzfarbe, feiner Goldrand,
 * cremefarbene Serifen-Ziffern. Sie poppen bei jeder Änderung kurz auf.
 * Wird nur über sync() gefüttert. Sprites liegen auf Ebene 1 (beim Antippen ignoriert).
 */
import * as THREE from 'three';
import { vertexColorMaterial } from './geometryUtils.js';
import { HELMET_BUILDERS, HELMET_HEIGHT, helmetMaterial, guardGeometry } from './helmets.js';
import { PROP_BUILDERS, FORT_TOP } from './props.js';
import { CIV_COLORS } from './palette.js';
import { TILE_TOP, uvToLocal } from './layout3d.js';
import { CONFIG } from '../game/config.js';

const HELMET_SCALE = 0.3;
const GUARD_SCALE = 0.27;
const HOVER = 0.24;           // Schwebehöhe des Helms über der Karte
const POP_TIME = 0.55;        // Dauer der Aufpopp-Animation (s)
export const SPRITE_LAYER = 1;

const SERIF = 'Georgia, "Times New Roman", serif';
const BADGE_W = 256;          // Canvas-Größe einer Plakette (2× für scharfe Kanten)
const BADGE_H = 112;
const BADGE_HEIGHT = 0.3;     // Höhe des Plaketten-Sprites in 3D-Einheiten (Plakette selbst ≈ 0.19)

const css = (c) => '#' + c.getHexString();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Plakette mit Verlauf, Schatten und doppeltem Rand (Gold außen, dunkel innen). */
function plaque(ctx, x, y, w, h, fillHex) {
  const base = new THREE.Color(fillHex);
  const light = base.clone().offsetHSL(0, 0.02, 0.1);
  const dark = base.clone().offsetHSL(0, 0, -0.12);
  // weicher Schatten
  ctx.save();
  ctx.shadowColor = 'rgba(20, 12, 4, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, x, y, w, h, h * 0.32);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, css(light));
  g.addColorStop(1, css(dark));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  // Goldrand + feine dunkle Innenlinie
  roundRect(ctx, x, y, w, h, h * 0.32);
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#d8b25a';
  ctx.stroke();
  roundRect(ctx, x + 6, y + 6, w - 12, h - 12, h * 0.26);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(40, 24, 10, 0.45)';
  ctx.stroke();
}

function numberText(ctx, text, cx, cy, size, color = '#fff6e2') {
  ctx.font = `bold ${size}px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(30, 16, 6, 0.55)';
  ctx.strokeText(text, cx, cy + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, cx, cy + 2);
}

/**
 * Truppen-Plakette.
 * @param {object} opts { troops, color, fortBase }  fortBase > 0 → Fort-Plakette „10 | +X“ (Grundstärke aus config)
 */
function drawBadge(canvas, { troops, color, fortBase = 0 }) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, BADGE_W, BADGE_H);
  const h = 72;
  const y = (BADGE_H - h) / 2;
  const size = 50;
  ctx.font = `bold ${size}px ${SERIF}`;

  if (!fortBase) {
    const text = String(troops);
    const w = Math.max(h, ctx.measureText(text).width + 44);
    plaque(ctx, (BADGE_W - w) / 2, y, w, h, color);
    numberText(ctx, text, BADGE_W / 2, BADGE_H / 2, size);
    return;
  }
  // Fort: links Stein-Grau mit der festen Grundstärke, rechts Besitzfarbe mit „+X“
  const left = String(fortBase);
  const right = troops > 0 ? `+${troops}` : '';
  ctx.font = `bold 40px ${SERIF}`;
  const wl = ctx.measureText(left).width + 34;
  ctx.font = `bold ${size}px ${SERIF}`;
  const wr = right ? ctx.measureText(right).width + 34 : 0;
  const w = Math.min(BADGE_W - 10, wl + wr);
  const x = (BADGE_W - w) / 2;
  plaque(ctx, x, y, w, h, right ? color : 0x8b8c8f);
  if (right) {
    // Steinfeld links als Einlage
    ctx.save();
    roundRect(ctx, x + 7, y + 7, wl - 4, h - 14, (h - 14) * 0.3);
    ctx.fillStyle = 'rgba(70, 72, 76, 0.92)';
    ctx.fill();
    ctx.restore();
    numberText(ctx, left, x + 7 + (wl - 4) / 2, BADGE_H / 2, 40, '#e9e4d8');
    numberText(ctx, right, x + wl + wr / 2 - 2, BADGE_H / 2, size);
  } else {
    numberText(ctx, left, BADGE_W / 2, BADGE_H / 2, 44, '#f2eee4');
  }
}

/** Schlaf-Medaillon: Pergament mit Goldrand, dunkelblaue Mondsichel und „z z“. */
function createSleepTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.shadowColor = 'rgba(20, 12, 4, 0.4)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(54, 50, 6, 64, 64, 54);
  g.addColorStop(0, '#fbf3df');
  g.addColorStop(1, '#e4d3ad');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#d0a84f';
  ctx.stroke();
  // Mondsichel
  ctx.beginPath();
  ctx.arc(52, 68, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#23345e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(63, 59, 23, 0, Math.PI * 2);
  ctx.fillStyle = '#f1e5c7';
  ctx.fill();
  // „z z“
  ctx.fillStyle = '#23345e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic bold 26px ${SERIF}`;
  ctx.fillText('z', 84, 52);
  ctx.font = `italic bold 18px ${SERIF}`;
  ctx.fillText('z', 97, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sprite(map, layerOrder) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true }));
  s.renderOrder = layerOrder;
  s.layers.set(SPRITE_LAYER);
  s.visible = false;
  return s;
}

function instanced(geometry, count, name, material = vertexColorMaterial) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.frustumCulled = false; // Instanzen sind über das ganze Brett verteilt
  return mesh;
}

// Ease-out mit leichtem Überschwingen (für das Aufpoppen)
const easeOutBack = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

/**
 * @param {{territories:Array}} mapData  state.map (Anker je Gebiet)
 * @param {Map<number, number>} capitalTop Gebiets-id → Höhe der Monument-Spitze
 * @param {{heightAt:(u,v)=>number}} terrain Geländehöhe (Marker stehen auf dem Boden)
 */
export function createMarkers(mapData, capitalTop, terrain) {
  const count = mapData.territories.length;
  const group = new THREE.Group();
  group.name = 'markers';

  const helmetMeshes = {};
  for (const [type, build] of Object.entries(HELMET_BUILDERS)) {
    helmetMeshes[type] = instanced(build(), count, 'helmets:' + type, helmetMaterial);
    group.add(helmetMeshes[type]);
  }
  const fortMesh = instanced(PROP_BUILDERS.fort(), count, 'forts');
  group.add(fortMesh);
  // Gerüstete Wächter: je Besitzer ein eigenes Modell (Helm & Farben im Landesstil)
  const guardMeshes = {};
  for (const type of Object.keys(HELMET_BUILDERS)) {
    guardMeshes[type] = instanced(guardGeometry(type), count, 'guards:' + type, helmetMaterial);
    group.add(guardMeshes[type]);
  }

  const sleepTexture = createSleepTexture();

  const slots = mapData.territories.map((t) => {
    const p = uvToLocal(t.anchor.u, t.anchor.v);
    const canvas = document.createElement('canvas');
    canvas.width = BADGE_W;
    canvas.height = BADGE_H;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const label = sprite(tex, 10);
    const sleep = sprite(sleepTexture, 11);
    group.add(label, sleep);
    return {
      id: t.id, x: p.x, z: p.z, label, canvas, tex, sleep,
      ground: TILE_TOP + terrain.heightAt(t.anchor.u, t.anchor.v),
      drawn: '', popAt: -10, phase: t.id * 0.77,
      mode: 'none', type: 'neutral', resting: false, base: TILE_TOP,
    };
  });

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const helmetOrder = {};
  let fortSlots = [];
  let lastTime = 0;

  /**
   * Zustand übernehmen.
   * @param {object} state  Spielzustand
   * @param {Set<number>} visible Gebiete, deren Truppenzahl der Betrachter sieht
   */
  function sync(state, visible) {
    for (const type of Object.keys(helmetMeshes)) helmetOrder[type] = [];
    fortSlots = [];

    for (const t of state.territories) {
      const m = slots[t.id];
      const seen = visible.has(t.id);
      m.type = t.owner || 'neutral';
      m.resting = seen && t.resting > 0;
      m.base = capitalTop.has(t.id) ? capitalTop.get(t.id) - 0.08 : m.ground;

      if (t.fort) {
        m.mode = 'fort';
        m.base = m.ground + FORT_TOP; // Schütze steht auf dem Turm
        fortSlots.push(m);
      } else if (!seen) {
        m.mode = 'none'; // Nebel: keine Anzeige (kein „?“) – nur die Besitzfarbe
      } else if (t.troops > 0) {
        m.mode = 'helmet';
        helmetOrder[m.type].push(m);
      } else {
        m.mode = 'none';
      }

      // Plakette: Truppen (Helm) bzw. „10 | +X“ (Grundstärke aus config) (Fort) – nur wenn sichtbar
      const showLabel = seen && (m.mode === 'helmet' || m.mode === 'fort');
      const fortBase = m.mode === 'fort' ? CONFIG.fortBaseStrength : 0;
      const key = `${m.type}:${t.troops}:${fortBase}`;
      if (showLabel && m.drawn !== key) {
        drawBadge(m.canvas, { troops: t.troops, color: CIV_COLORS[m.type], fortBase });
        m.tex.needsUpdate = true;
        if (m.drawn !== '') m.popAt = lastTime; // Änderung → aufpoppen
        m.drawn = key;
      }
      if (!showLabel) m.drawn = '';
      m.label.visible = showLabel;
      m.sleep.visible = m.resting && showLabel;
    }

    for (const [type, mesh] of Object.entries(helmetMeshes)) {
      mesh.count = helmetOrder[type].length;
      mesh.boundingSphere = null; // für das Antippen neu berechnen
    }

    // Forts + Wächter (statisch)
    const guardCount = {};
    for (const type of Object.keys(guardMeshes)) guardCount[type] = 0;
    fortSlots.forEach((m, i) => {
      _m.makeTranslation(m.x, m.ground, m.z);
      fortMesh.setMatrixAt(i, _m);
      _q.setFromEuler(_e.set(0, 0.5, 0));
      _p.set(m.x, m.ground + FORT_TOP, m.z);
      _s.setScalar(GUARD_SCALE);
      _m.compose(_p, _q, _s);
      guardMeshes[m.type].setMatrixAt(guardCount[m.type]++, _m);
    });
    fortMesh.count = fortSlots.length;
    fortMesh.instanceMatrix.needsUpdate = true;
    fortMesh.boundingSphere = null;
    for (const [type, mesh] of Object.entries(guardMeshes)) {
      mesh.count = guardCount[type];
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    }
    update(lastTime);
  }

  /** Animation pro Frame. */
  function update(t) {
    lastTime = t;
    // Helme: wippen bzw. schläfrig kippen
    for (const [type, list] of Object.entries(helmetOrder)) {
      const mesh = helmetMeshes[type];
      list.forEach((m, i) => {
        let yOff;
        if (m.resting) {
          yOff = Math.sin(t * 1.2 + m.phase) * 0.008;
          _e.set(0, 0.35, 0.32 + Math.sin(t * 1.2 + m.phase) * 0.04);
        } else {
          yOff = Math.sin(t * 2 + m.phase) * 0.02;
          _e.set(0, 0.35 + Math.sin(t * 0.6 + m.phase) * 0.15, 0);
        }
        _q.setFromEuler(_e);
        _p.set(m.x, m.base + HOVER + yOff, m.z);
        _s.setScalar(HELMET_SCALE);
        _m.compose(_p, _q, _s);
        mesh.setMatrixAt(i, _m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Plaketten und Schlaf-Medaillon
    const aspect = BADGE_W / BADGE_H;
    for (const m of slots) {
      if (!m.label.visible) continue;
      const top = m.mode === 'fort' ? m.base + 0.27 : m.base + HOVER + HELMET_HEIGHT * HELMET_SCALE;

      // Aufpoppen bei Änderung
      const k = (t - m.popAt) / POP_TIME;
      // klein → kurz größer als normal → normal
      const pop = k >= 0 && k < 1 ? 0.5 + 0.5 * easeOutBack(k) + 0.3 * Math.sin(k * Math.PI) * (1 - k) : 1;
      const lift = k >= 0 && k < 1 ? Math.sin(k * Math.PI) * 0.1 : 0;
      const breathe = 1 + Math.sin(t * 1.6 + m.phase) * 0.025;
      const s = pop * breathe;
      m.label.scale.set(BADGE_HEIGHT * aspect * s, BADGE_HEIGHT * s, 1);
      m.label.position.set(m.x, top + 0.13 + lift, m.z);

      if (m.sleep.visible) {
        const bob = Math.sin(t * 1.6 + m.phase) * 0.025;
        m.sleep.position.set(m.x + 0.22, top + 0.34 + bob, m.z);
        m.sleep.scale.set(0.3, 0.3, 1);
      }
    }
  }

  return {
    group, sync, update,
    pickables: [...Object.values(helmetMeshes), fortMesh, ...Object.values(guardMeshes)],
  };
}
