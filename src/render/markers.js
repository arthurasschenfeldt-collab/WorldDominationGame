/*
 * Zeigt den Spielzustand auf dem Brett an:
 *   - 3D-Helm je Feld (Zivilisation des Besitzers bzw. neutraler Marker)
 *   - Zahlen-Schild mit der Truppenanzahl
 *   - Schlafsymbol "Zzz" über ruhenden Truppen (Ruhe-Regel)
 *   - Forts
 *
 * Wird nur über sync(state) gefüttert – kennt keine Spielregeln.
 * Zahlen-Schilder und Zzz sind Sprites auf Ebene 1, damit sie beim
 * Antippen (Raycast auf Ebene 0) nicht stören.
 */
import * as THREE from 'three';
import { vertexColorMaterial } from './geometryUtils.js';
import { HELMET_BUILDERS, HELMET_HEIGHT } from './helmets.js';
import { PROP_BUILDERS, FORT_HEIGHT } from './props.js';
import { CIV_COLORS } from './palette.js';
import { TILE_TOP, tileCenter } from './layout3d.js';

const HELMET_SCALE = 0.34;
const HOVER = 0.32;           // Schwebehöhe des Helms über normalen Feldern
export const SPRITE_LAYER = 1;

// ---- Canvas-Texturen -------------------------------------------------------

function hexToCss(hex) {
  return '#' + hex.toString(16).padStart(6, '0');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Zahlen-Schild (Truppen) in der Farbe des Besitzers. */
function drawLabel(canvas, troops, colorHex) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  roundRect(ctx, 6, 6, canvas.width - 12, canvas.height - 12, 26);
  ctx.fillStyle = hexToCss(colorHex);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255, 248, 230, 0.95)';
  ctx.stroke();
  ctx.font = 'bold 50px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.strokeText(String(troops), canvas.width / 2, canvas.height / 2 + 3);
  ctx.fillStyle = '#fff';
  ctx.fillText(String(troops), canvas.width / 2, canvas.height / 2 + 3);
}

/** Schlafsymbol: drei Z in einer Blase (einmal erzeugt, von allen geteilt). */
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
  const zs = [[44, 82, 46], [70, 58, 34], [90, 38, 24]];
  for (const [x, y, size] of zs) {
    ctx.font = `bold ${size}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
    ctx.fillText('Z', x, y);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---- Marker-Ebene --------------------------------------------------------

/**
 * @param {number} gridSize
 * @param {Map<number, number>} capitalTop Feld-id → Höhe der Monument-Spitze
 */
export function createMarkers(gridSize, capitalTop) {
  const count = gridSize * gridSize;
  const group = new THREE.Group();
  group.name = 'markers';

  // Ein InstancedMesh je Helm-Typ (Platz für alle Felder)
  const helmetMeshes = {};
  for (const [type, build] of Object.entries(HELMET_BUILDERS)) {
    const mesh = new THREE.InstancedMesh(build(), vertexColorMaterial, count);
    mesh.name = 'helmets:' + type;
    mesh.castShadow = true;
    mesh.count = 0;
    mesh.frustumCulled = false; // Instanzen sind über das Brett verteilt
    helmetMeshes[type] = mesh;
    group.add(mesh);
  }

  const fortMesh = new THREE.InstancedMesh(PROP_BUILDERS.fort(), vertexColorMaterial, count);
  fortMesh.name = 'forts';
  fortMesh.castShadow = true;
  fortMesh.receiveShadow = true;
  fortMesh.count = 0;
  fortMesh.frustumCulled = false;
  group.add(fortMesh);

  const sleepTexture = createSleepTexture();
  const tiles = []; // pro Feld: Sprites + zuletzt gezeichneter Inhalt

  for (let id = 0; id < count; id++) {
    const x = id % gridSize;
    const y = Math.floor(id / gridSize);
    const c = tileCenter(x, y, gridSize);

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 80;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    label.scale.set(0.42, 0.26, 1);
    label.renderOrder = 10;
    label.layers.set(SPRITE_LAYER);
    group.add(label);

    const sleep = new THREE.Sprite(new THREE.SpriteMaterial({ map: sleepTexture, depthTest: false, transparent: true }));
    sleep.scale.set(0.38, 0.38, 1);
    sleep.renderOrder = 11;
    sleep.layers.set(SPRITE_LAYER);
    sleep.visible = false;
    group.add(sleep);

    tiles.push({ id, c, label, canvas, tex, sleep, drawn: '', type: 'neutral', resting: false, hover: HOVER, phase: id * 0.7 });
  }

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3(HELMET_SCALE, HELMET_SCALE, HELMET_SCALE);
  const order = {}; // typ → Liste der Felder in Instanz-Reihenfolge

  /** Zustand übernehmen (nach jeder Änderung aufrufen). */
  function sync(state) {
    for (const type of Object.keys(helmetMeshes)) order[type] = [];
    let forts = 0;

    for (const t of state.tiles) {
      const m = tiles[t.id];
      const type = t.owner || 'neutral';
      m.type = type;
      m.resting = t.resting > 0;
      order[type].push(m);

      // Schwebehöhe: über Monument bzw. Fort
      let base = TILE_TOP;
      if (capitalTop.has(t.id)) base = capitalTop.get(t.id) - 0.12;
      else if (t.fort) base = TILE_TOP + FORT_HEIGHT - 0.1;
      m.hover = base + HOVER;

      if (t.fort) {
        _m.makeTranslation(m.c.x, TILE_TOP, m.c.z);
        fortMesh.setMatrixAt(forts++, _m);
      }

      // Zahlen-Schild nur neu zeichnen, wenn sich etwas geändert hat
      const key = type + ':' + t.troops;
      if (m.drawn !== key) {
        drawLabel(m.canvas, t.troops, CIV_COLORS[type]);
        m.tex.needsUpdate = true;
        m.drawn = key;
      }
      m.sleep.visible = m.resting;
    }

    for (const [type, mesh] of Object.entries(helmetMeshes)) {
      mesh.count = order[type].length;
      mesh.boundingSphere = null; // für das Antippen neu berechnen lassen
    }
    fortMesh.count = forts;
    fortMesh.instanceMatrix.needsUpdate = true;
    fortMesh.boundingSphere = null;
    update(lastTime); // Helme sofort an die richtige Stelle setzen
  }

  /** Animation pro Frame: Helme wippen, ruhende Helme kippen schläfrig zur Seite. */
  let lastTime = 0;
  function update(t) {
    lastTime = t;
    for (const [type, list] of Object.entries(order)) {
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
        _p.set(m.c.x, m.hover + yOff, m.c.z);
        _m.compose(_p, _q, _s);
        mesh.setMatrixAt(i, _m);

        const top = m.hover + HELMET_HEIGHT * HELMET_SCALE;
        m.label.position.set(m.c.x, top + 0.14, m.c.z);
        if (m.resting) {
          const bob = Math.sin(t * 2.2 + m.phase) * 0.03;
          m.sleep.position.set(m.c.x + 0.26, top + 0.4 + bob, m.c.z);
          m.sleep.material.opacity = 0.75 + Math.sin(t * 2.2 + m.phase) * 0.25;
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return { group, sync, update, pickables: [...Object.values(helmetMeshes), fortMesh] };
}
