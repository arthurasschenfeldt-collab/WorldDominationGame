/*
 * Das schwebende Diorama-Brett (nur Grafik, keine Spiellogik).
 *
 * Aufbau von oben nach unten:
 *   1. Gebietskacheln (gridSize × gridSize) – leicht abgesetzt, die Fugen
 *      dazwischen deuten das Raster an
 *   2. Randschicht aus warmem Stein (etwas breiter → kleine Überhang-Kante)
 *   3. Erdschicht
 *   4. Steinschicht mit herausstehenden Steinbrocken
 *   5. Sich nach unten verjüngender Felssockel
 *   + weicher Kontaktschatten weit unter dem Brett
 *
 * Koordinaten: Die Oberkante der Grasschicht liegt bei y = 0, die Brettmitte
 * bei x = 0 / z = 0. Ein Gebiet ist TILE Einheiten breit.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { TILE, TILE_GAP, TILE_HEIGHT, TILE_TOP, tileCenter } from './layout3d.js';
import { mulberry32 } from '../game/rng.js';

export { TILE };

// Farbpalette (warmer Miniatur-Look)
const COLORS = {
  rim: 0x8a7458,       // Rand/Fugen unter den Feldern (warmer Stein)
  soil: 0xa9825b,
  soilDark: 0x8f6c4b,
  stone: 0xbfac92,
  stoneDark: 0x9c8c78,
  rock: 0xa39482,
};

/*
 * Kleine deterministische Pseudo-Zufallsfunktion (nur für die Optik).
 * Liefert für dieselben Eingaben immer denselben Wert 0..1,
 * damit das Brett bei jedem Laden gleich aussieht.
 */
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function standardMaterial(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...extra });
}

/** Feine Körnung (Sand/Pflaster-Look) als kleine, wiederholte Textur. */
function createGrainTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 128, 128);
  const rng = mulberry32(77);
  for (let i = 0; i < 900; i++) {
    const v = 200 + Math.floor(rng() * 55);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.floor(rng() * 128), Math.floor(rng() * 128), 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Gebietskacheln als InstancedMesh (eine Zeichen-Operation für alle Felder).
 * Instanz-Nummer = Feld-id (y * gridSize + x).
 */
function createTiles(gridSize, colors) {
  const size = TILE - TILE_GAP;
  const geo = new RoundedBoxGeometry(size, TILE_HEIGHT, size, 2, 0.035);
  const mat = standardMaterial(0xffffff, { map: createGrainTexture() });
  const mesh = new THREE.InstancedMesh(geo, mat, gridSize * gridSize);
  mesh.name = 'tiles';
  mesh.receiveShadow = true;

  const m = new THREE.Matrix4();
  for (let id = 0; id < gridSize * gridSize; id++) {
    const c = tileCenter(id % gridSize, Math.floor(id / gridSize), gridSize);
    m.makeTranslation(c.x, TILE_TOP - TILE_HEIGHT / 2, c.z);
    mesh.setMatrixAt(id, m);
    mesh.setColorAt(id, colors[id]);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  return mesh;
}

/** Eine flache, abgerundete Schicht des Sockels. */
function createLayer(width, height, topY, color, radius = 0.12) {
  const geo = new RoundedBoxGeometry(width, height, width, 3, radius);
  const mesh = new THREE.Mesh(geo, standardMaterial(color));
  mesh.position.y = topY - height / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Herausstehende Steinbrocken rund um die Steinschicht. */
function createStoneChunks(width, centerY, count) {
  const geo = new THREE.DodecahedronGeometry(0.16, 0);
  // Dodekaeder (detail 0) hat bereits kantige Flächennormalen
  const mat = standardMaterial(0xffffff);
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const half = width / 2;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pos = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const side = i % 4;                       // reihum alle vier Seiten
    const t = (hash2(i, 1) - 0.5) * width * 0.92; // Position entlang der Seite
    const out = half + 0.02;
    const y = centerY + (hash2(i, 2) - 0.5) * 0.9;
    if (side === 0) pos.set(t, y, out);
    else if (side === 1) pos.set(out, y, t);
    else if (side === 2) pos.set(t, y, -out);
    else pos.set(-out, y, t);

    e.set(hash2(i, 3) * 3, hash2(i, 4) * 3, hash2(i, 5) * 3);
    q.setFromEuler(e);
    const s = 0.6 + hash2(i, 6) * 0.8;
    scale.set(s, s * 0.7, s);
    m.compose(pos, q, scale);
    mesh.setMatrixAt(i, m);

    color.setHex(hash2(i, 7) > 0.5 ? COLORS.stoneDark : COLORS.rock);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  return mesh;
}

/** Felssockel, der sich nach unten verjüngt (Pyramidenstumpf). */
function createTaperedBase(topWidth, bottomWidth, height, topY) {
  // Ein Zylinder mit 4 Segmenten ist ein quadratischer Stumpf.
  // Radius = halbe Diagonale = Kantenlänge / √2
  let geo = new THREE.CylinderGeometry(
    topWidth / Math.SQRT2, bottomWidth / Math.SQRT2, height, 4, 2);
  // Kantige Optik: Ecken nicht teilen, Normalen je Fläche berechnen
  geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, standardMaterial(COLORS.rock));
  mesh.rotation.y = Math.PI / 4; // Kanten parallel zum Brett ausrichten
  mesh.position.y = topY - height / 2;
  mesh.castShadow = true;
  return mesh;
}

/** Weicher, runder Kontaktschatten als Textur (kein teurer Echtzeit-Schatten). */
function createContactShadow(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(20, 16, 30, 0.75)');
  g.addColorStop(0.45, 'rgba(20, 16, 30, 0.35)');
  g.addColorStop(1, 'rgba(20, 16, 30, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = -1;
  mesh.name = 'contactShadow';
  return mesh;
}

/**
 * Baut das komplette Brett.
 * @param {number} gridSize Anzahl Gebiete pro Seite (aus CONFIG.gridSize)
 * @param {THREE.Color[]} tileColors Bodenfarbe je Feld-id
 * @returns {{ group, shadow, tiles, size, setHighlight(id|null), update(timeSec) }}
 */
export function createBoard(gridSize, tileColors) {
  const size = gridSize * TILE;
  const group = new THREE.Group();
  group.name = 'board';

  const tiles = createTiles(gridSize, tileColors);
  group.add(tiles);

  // Schichten: Breite, Höhe, Oberkante
  group.add(createLayer(size + 0.4, 0.28, 0, COLORS.rim, 0.1));
  group.add(createLayer(size + 0.25, 0.55, -0.28, COLORS.soil));
  group.add(createLayer(size + 0.2, 0.25, -0.83, COLORS.soilDark, 0.08));
  group.add(createLayer(size + 0.15, 0.7, -1.08, COLORS.stone));
  group.add(createStoneChunks(size + 0.15, -1.43, 64));
  group.add(createTaperedBase(size + 0.05, size * 0.86, 0.9, -1.78));

  // Schatten liegt außerhalb der Gruppe, damit er nicht mitschwebt
  const shadow = createContactShadow(size * 1.9);
  shadow.position.y = -4.6;

  const baseShadowOpacity = 0.9;

  // --- Hervorhebung eines Feldes (angehoben + heller) ---------------------
  const _m = new THREE.Matrix4();
  const _c = new THREE.Color();
  let highlighted = null;

  function placeTile(id, lift, bright) {
    const c = tileCenter(id % gridSize, Math.floor(id / gridSize), gridSize);
    _m.makeTranslation(c.x, TILE_TOP - TILE_HEIGHT / 2 + lift, c.z);
    tiles.setMatrixAt(id, _m);
    _c.copy(tileColors[id]);
    if (bright) _c.offsetHSL(0, 0.05, 0.08);
    tiles.setColorAt(id, _c);
    tiles.instanceMatrix.needsUpdate = true;
    tiles.instanceColor.needsUpdate = true;
  }

  /** Feld hervorheben (null = keine Hervorhebung). */
  function setHighlight(id) {
    if (highlighted !== null) placeTile(highlighted, 0, false);
    highlighted = id;
    if (id !== null) placeTile(id, 0.025, true);
  }

  /** Sanftes Schweben + Schatten, der dabei leicht atmet. */
  function update(timeSec) {
    const bob = Math.sin(timeSec * 0.8) * 0.07;
    group.position.y = bob;
    const s = 1 - bob * 0.6;
    shadow.scale.set(s, s, 1);
    shadow.material.opacity = baseShadowOpacity - bob * 1.5;
  }

  return { group, shadow, tiles, size, setHighlight, update };
}
