/*
 * Animierte Hauptstadt-Mauer: Mauerring um jede Hauptstadt mit genau 20 Wächtern
 * (passend zur Befestigung CONFIG.capitalWallStrength = 20 Soldaten).
 *
 * Animationen (Dauer in config.js → view.capitalWall):
 *   Aufbau     – beim Spielstart wachsen die Mauerstücke nacheinander aus dem Boden,
 *                danach erscheinen die Wächter
 *   Erschütterung – bei einem Angriff auf die Hauptstadt (onAttack) bebt die Mauer kurz,
 *                die Wächter zucken
 *   Einsturz   – fällt die Hauptstadt (Besitzer ≠ Gründer), kippen die Mauerstücke nach
 *                außen und sinken zu Trümmern, die Wächter verschwinden
 *   Ruhe       – Wächter wiegen sich leicht
 *
 * Mauerstücke stehen nur im Hauptstadt-Gebiet, nie auf dem Stadtnamen, im Wasser oder
 * außerhalb der Karte. Alles als InstancedMesh (3 Zeichenaufrufe für alle 4 Städte).
 */
import * as THREE from 'three';
import { CONFIG } from '../game/config.js';
import { mulberry32 } from '../game/rng.js';
import { part, mergeParts, box, cyl, sphere, cone, vertexColorMaterial } from './geometryUtils.js';
import { CIV_COLORS } from './palette.js';
import { TILE_TOP, HALF, uvToLocal } from './layout3d.js';
import { waterDepth } from './water.js';
import { mapLabels, onLabel } from './mapLabels.js';

const V = CONFIG.view.capitalWall;
const SOLDIERS = CONFIG.capitalWallStrength; // 20 Wächter = 20 Soldaten Befestigung
const W = 1 / HALF;                          // eine 3D-Einheit in normierten Koordinaten

/** Mauerstück entlang x (Länge ≈ 0.16), mit Wehrgang und Zinnen. */
function wallPiece() {
  const stone = 0xb8ad98;
  const p = [
    part(box(0.165, 0.1, 0.045), stone, { y: 0.05 }),
    part(box(0.17, 0.012, 0.055), 0xa39883, { y: 0.104 }),
  ];
  for (let i = 0; i < 5; i++) p.push(part(box(0.022, 0.022, 0.05), stone, { x: -0.066 + i * 0.033, y: 0.121 }));
  return mergeParts(p);
}

/** Runder Mauerturm. */
function tower() {
  const stone = 0xb1a690;
  const p = [
    part(cyl(0.042, 0.047, 0.15, 12), stone, { y: 0.075 }),
    part(cyl(0.05, 0.05, 0.014, 12), 0x9d927d, { y: 0.157 }),
    part(cone(0.052, 0.07, 12), 0x8a5a3a, { y: 0.2 }),
  ];
  return mergeParts(p);
}

/** Kleiner Mauer-Wächter (weiß → per Instanzfarbe in Besitzfarbe getönt). */
function soldier() {
  return mergeParts([
    part(cyl(0.012, 0.016, 0.045, 8), 0xffffff, { y: 0.023 }),     // Körper
    part(sphere(0.011, 8, 6), 0xf2e2cc, { y: 0.055 }),             // Kopf
    part(cone(0.013, 0.016, 8), 0xe6e6e6, { y: 0.07 }),            // Helm
    part(cyl(0.0022, 0.0022, 0.09, 4), 0xd9c9a8, { x: 0.016, y: 0.045 }), // Speer
    part(cyl(0.012, 0.012, 0.004, 10), 0xffffff, { x: -0.014, y: 0.03, z: 0.006, rz: Math.PI / 2 }), // Schild
  ]);
}

const ease = (x) => 1 - (1 - x) ** 3;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

/**
 * @param {object} gen     generateMap() (locate)
 * @param {object} mapData state.map
 */
export function createCapitalWalls(gen, mapData) {
  const labels = mapLabels(mapData);
  const cities = [];

  for (const cap of mapData.territories.filter((t) => t.capitalOf)) {
    const rng = mulberry32(8800 + cap.cls);
    const inside = (u, v) => Math.abs(u) < 0.965 && Math.abs(v) < 0.965
      && gen.locate(u, v) === cap.id && waterDepth(u, v) < -0.01 && !onLabel(labels, u, v, 0.006);
    const pieces = [];
    for (let k = 0; k < V.segments; k++) {
      const a = (k / V.segments) * Math.PI * 2;
      const u = cap.anchor.u + Math.cos(a) * V.radius * W;
      const v = cap.anchor.v + Math.sin(a) * V.radius * W;
      if (!inside(u, v)) continue;
      const p = uvToLocal(u, v);
      pieces.push({ x: p.x, z: p.z, a, tower: k % 5 === 0, delay: rng(), fallDelay: rng() });
    }
    // Reihenfolge des Aufbaus: rundherum
    pieces.forEach((p, i) => { p.order = i / Math.max(1, pieces.length - 1); });
    // 20 Wächter gleichmäßig auf die Mauerstücke verteilen (nicht auf Türme)
    const walls = pieces.filter((p) => !p.tower);
    const guards = [];
    for (let i = 0; i < SOLDIERS && walls.length; i++) {
      const p = walls[Math.floor((i + 0.5) * walls.length / SOLDIERS)];
      const n = guards.filter((gd) => gd.piece === p).length; // mehrere je Stück nebeneinander
      guards.push({ piece: p, slot: n, phase: rng() * 6 });
    }
    guards.forEach((gd) => {
      const total = guards.filter((o) => o.piece === gd.piece).length;
      gd.offset = (gd.slot - (total - 1) / 2) * 0.05;
    });
    cities.push({
      id: cap.id, civ: cap.capitalOf, pieces, guards,
      held: null, buildStart: -99, shakeStart: -99, fallStart: -99,
    });
  }

  const count = (fn) => cities.reduce((n, c) => n + fn(c), 0);
  const wallMesh = new THREE.InstancedMesh(wallPiece(), vertexColorMaterial, count((c) => c.pieces.filter((p) => !p.tower).length));
  const towerMesh = new THREE.InstancedMesh(tower(), vertexColorMaterial, count((c) => c.pieces.filter((p) => p.tower).length));
  const guardMesh = new THREE.InstancedMesh(soldier(), vertexColorMaterial, count((c) => c.guards.length));
  const group = new THREE.Group();
  group.name = 'capitalWalls';
  for (const m of [wallMesh, towerMesh, guardMesh]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }
  // Wächter in der Farbe ihrer Zivilisation
  const c = new THREE.Color();
  let gi = 0;
  for (const city of cities) for (let i = 0; i < city.guards.length; i++) guardMesh.setColorAt(gi++, c.setHex(CIV_COLORS[city.civ]));
  guardMesh.instanceColor.needsUpdate = true;

  let now = 0;
  let lastRound = null;

  /** Zustand übernehmen: Aufbau bei (Wieder-)Besitz, Einsturz bei Eroberung. */
  function sync(state) {
    const restart = lastRound !== null && state.round < lastRound; // neues Spiel → Mauern neu aufbauen
    lastRound = state.round;
    for (const city of cities) {
      const held = state.territories[city.id].owner === city.civ;
      if (held && (city.held !== true || restart)) city.buildStart = null; // startet im nächsten Bild
      if (!held && city.held === true) city.fallStart = now;
      city.held = held;
    }
  }

  /** Angriff auf ein Gebiet: Ist es eine (gehaltene) Hauptstadt, bebt ihre Mauer. */
  function onAttack(territoryId) {
    const city = cities.find((ct) => ct.id === territoryId);
    if (city && city.held) city.shakeStart = now;
  }

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();

  /** Zustand eines Mauerstücks zur Zeit t → { grow, tilt, sink, shake } */
  function pieceState(city, p, t) {
    const grow = city.held === false && city.fallStart < 0 ? 0
      : ease(clamp01((t - city.buildStart - p.order * V.buildSeconds * 0.75) / (V.buildSeconds * 0.25)));
    let tilt = 0;
    let sink = 0;
    if (city.held === false) {
      const f = ease(clamp01((t - city.fallStart - p.fallDelay * V.fallSeconds * 0.5) / (V.fallSeconds * 0.5)));
      tilt = f * (0.6 + p.fallDelay * 0.7);
      sink = f * 0.06;
    }
    const sk = clamp01(1 - (t - city.shakeStart) / V.shakeSeconds);
    const shake = sk > 0 ? Math.sin(t * 55 + p.delay * 9) * 0.012 * sk : 0;
    return { grow: city.held === false ? 1 : grow, tilt, sink, shake };
  }

  function update(t) {
    now = t;
    for (const city of cities) if (city.buildStart === null) city.buildStart = t + 0.3;
    let wi = 0;
    let ti = 0;
    for (const city of cities) {
      for (const p of city.pieces) {
        const s = pieceState(city, p, t);
        p.s = s;
        e.set(s.tilt, -p.a + Math.PI / 2 + s.shake * 3, 0);
        q.setFromEuler(e);
        pos.set(p.x + s.shake, TILE_TOP - s.sink - (1 - s.grow) * 0.02, p.z);
        scl.set(1, Math.max(0.001, s.grow * (1 - s.tilt * 0.3)), 1);
        m.compose(pos, q, scl);
        if (p.tower) towerMesh.setMatrixAt(ti++, m);
        else wallMesh.setMatrixAt(wi++, m);
      }
    }
    let gIdx = 0;
    for (const city of cities) {
      for (const gd of city.guards) {
        const p = gd.piece;
        const s = p.s;
        // Wächter erscheinen erst, wenn ihr Mauerstück steht; beim Einsturz verschwinden sie
        const show = city.held === false ? 1 - clamp01(s.tilt * 2) : clamp01((s.grow - 0.8) / 0.2);
        const tx = Math.sin(p.a) * -gd.offset;
        const tz = Math.cos(p.a) * gd.offset;
        const jump = Math.abs(s.shake) * 3;
        e.set(Math.sin(t * 1.3 + gd.phase) * 0.06, -p.a + Math.PI / 2 + Math.PI, 0);
        q.setFromEuler(e);
        pos.set(p.x + tx, TILE_TOP + 0.11 * s.grow + jump - s.sink, p.z + tz);
        scl.setScalar(Math.max(0.001, show) * 1.6);
        m.compose(pos, q, scl);
        guardMesh.setMatrixAt(gIdx++, m);
      }
    }
    wallMesh.instanceMatrix.needsUpdate = true;
    towerMesh.instanceMatrix.needsUpdate = true;
    guardMesh.instanceMatrix.needsUpdate = true;
  }

  update(0);
  return { group, sync, update, onAttack, guardCount: (id) => cities.find((ct) => ct.id === id)?.guards.length ?? 0 };
}
