/*
 * Zeigt den Spielzustand auf der Karte an (je Gebiet am „Anker“):
 *
 *   Normales Gebiet, Truppen sichtbar, > 0  → 3D-Helm + Zahlen-Schild
 *   Normales Gebiet, Truppen sichtbar, = 0  → nichts (nur Besitzfarbe der Karte)
 *   Truppen NICHT sichtbar (Nebel)          → waberndes „?“ in Besitzfarbe, kein Helm
 *   Fort                                    → Bastion + Schütze oben, darüber Zahl bzw. „?“
 *   Ruhende Truppen (sichtbar)              → „Zzz“ über Helm/Schütze, Helm kippt schläfrig
 *
 * Zahlen poppen bei jeder Änderung kurz auf. Wird nur über sync() gefüttert.
 * Sprites liegen auf Ebene 1 (beim Antippen ignoriert).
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

const FONT = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const hexToCss = (hex) => '#' + hex.toString(16).padStart(6, '0');

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Zahlen-Schild mit Farbverlauf in Besitzfarbe (oder Nebel-„?“). */
function drawLabel(canvas, text, colorHex, fog) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const base = new THREE.Color(colorHex);
  const light = base.clone().offsetHSL(0, 0, 0.12).getHexString();
  const dark = base.clone().offsetHSL(0, 0, -0.12).getHexString();

  // Schild so breit wie nötig (kurze Zahlen → schmales Schild)
  ctx.font = `bold 50px ${FONT}`;
  const pillW = Math.min(w - 12, Math.max(110, ctx.measureText(text).width + 44));
  roundRect(ctx, (w - pillW) / 2, 8, pillW, h - 16, 26);
  if (fog) {
    ctx.fillStyle = 'rgba(70, 76, 96, 0.82)';
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#' + light);
    grad.addColorStop(1, '#' + dark);
    ctx.fillStyle = grad;
  }
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = fog ? hexToCss(colorHex) : 'rgba(255, 248, 230, 0.95)';
  ctx.stroke();

  // Schrift verkleinern, bis der Text passt (z. B. „15+12“ am Fort)
  let size = 50;
  ctx.font = `bold ${size}px ${FONT}`;
  while (ctx.measureText(text).width > w - 40 && size > 24) {
    size -= 3;
    ctx.font = `bold ${size}px ${FONT}`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.strokeText(text, w / 2, h / 2 + 3);
  ctx.fillStyle = fog ? '#e6ebff' : '#fff';
  ctx.fillText(text, w / 2, h / 2 + 3);
}

/** Weiche Nebelwolke (geteilt von allen „?“). */
function createMistTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const blobs = [[64, 64, 52], [40, 58, 30], [88, 56, 32], [60, 84, 30], [74, 40, 26]];
  for (const [x, y, r] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(225, 230, 245, 0.55)');
    g.addColorStop(1, 'rgba(225, 230, 245, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Schlafsymbol: drei Z in einer Blase. */
function createSleepTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(32, 42, 84, 0.88)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(230, 238, 255, 0.95)';
  ctx.stroke();
  ctx.fillStyle = '#e8f0ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [x, y, size] of [[44, 82, 46], [70, 58, 34], [90, 38, 24]]) {
    ctx.font = `bold ${size}px ${FONT}`;
    ctx.fillText('Z', x, y);
  }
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
  const mistTexture = createMistTexture();

  const slots = mapData.territories.map((t) => {
    const p = uvToLocal(t.anchor.u, t.anchor.v);
    const canvas = document.createElement('canvas');
    canvas.width = 176;
    canvas.height = 80;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const label = sprite(tex, 10);
    const sleep = sprite(sleepTexture, 11);
    const mist = sprite(mistTexture, 9);
    group.add(mist, label, sleep);
    return {
      id: t.id, x: p.x, z: p.z, label, canvas, tex, sleep, mist,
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
        m.mode = 'fog';
      } else if (t.troops > 0) {
        m.mode = 'helmet';
        helmetOrder[m.type].push(m);
      } else {
        m.mode = 'none';
      }

      // Schild: Zahl, „?“ oder nichts. Fort: Grundstärke + bewegliche Truppen („15+4“)
      const showLabel = m.mode === 'helmet' || m.mode === 'fog' || m.mode === 'fort';
      let text = seen ? String(t.troops) : '?';
      if (m.mode === 'fort' && seen) text = t.troops > 0 ? `${CONFIG.fortBaseStrength}+${t.troops}` : String(CONFIG.fortBaseStrength);
      const key = `${m.type}:${text}:${seen}`;
      if (showLabel && m.drawn !== key) {
        drawLabel(m.canvas, text, CIV_COLORS[m.type], !seen);
        m.tex.needsUpdate = true;
        if (m.drawn !== '') m.popAt = lastTime; // Änderung → aufpoppen
        m.drawn = key;
      }
      if (!showLabel) m.drawn = '';
      m.label.visible = showLabel;
      m.mist.visible = m.mode === 'fog' || (m.mode === 'fort' && !seen);
      m.sleep.visible = m.resting && m.mode !== 'none';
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

    // Schilder, Nebel, Zzz
    for (const m of slots) {
      if (!m.label.visible) continue;
      let top;
      if (m.mode === 'fort') top = m.base + 0.27;
      else if (m.mode === 'helmet') top = m.base + HOVER + HELMET_HEIGHT * HELMET_SCALE;
      else top = m.base + 0.2; // Nebel: schwebt tiefer, ohne Helm

      // Aufpoppen bei Änderung
      const k = (t - m.popAt) / POP_TIME;
      // klein → kurz größer als normal → normal
      const pop = k >= 0 && k < 1 ? 0.5 + 0.5 * easeOutBack(k) + 0.3 * Math.sin(k * Math.PI) * (1 - k) : 1;
      const lift = k >= 0 && k < 1 ? Math.sin(k * Math.PI) * 0.1 : 0;
      const breathe = 1 + Math.sin(t * 1.6 + m.phase) * 0.025;
      const s = pop * breathe;
      m.label.scale.set(0.5 * s, 0.227 * s, 1);

      if (m.mist.visible) {
        // Wabernder Nebel um das „?“
        const drift = Math.sin(t * 0.9 + m.phase);
        m.mist.position.set(m.x + drift * 0.03, top + 0.02, m.z);
        m.mist.material.rotation = t * 0.25 + m.phase;
        const ms = 0.62 + Math.sin(t * 1.3 + m.phase) * 0.06;
        m.mist.scale.set(ms, ms, 1);
        m.mist.material.opacity = 0.75 + Math.sin(t * 2.1 + m.phase) * 0.2;
        m.label.material.opacity = 0.78 + Math.sin(t * 2.6 + m.phase) * 0.18;
        m.label.position.set(m.x, top + 0.04 + Math.sin(t * 1.7 + m.phase) * 0.025, m.z);
      } else {
        m.label.material.opacity = 1;
        m.label.position.set(m.x, top + 0.14 + lift, m.z);
      }

      if (m.sleep.visible) {
        const bob = Math.sin(t * 2.2 + m.phase) * 0.03;
        m.sleep.position.set(m.x + 0.26, top + 0.42 + bob, m.z);
        m.sleep.scale.set(0.38, 0.38, 1);
        m.sleep.material.opacity = 0.75 + Math.sin(t * 2.2 + m.phase) * 0.25;
      }
    }
  }

  return {
    group, sync, update,
    pickables: [...Object.values(helmetMeshes), fortMesh, ...Object.values(guardMeshes)],
  };
}
