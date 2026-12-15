/*
 * Wolken rund um und unter dem schwebenden Brett (rein atmosphärisch).
 *
 * Drei Schichten aus weichen Wolkenballen (InstancedMesh):
 *   1. Kranz: Wolken rund um den Rahmen, unterhalb der Kartenhöhe
 *   2. Unterseite: eine Wolkendecke unter dem Brett
 *   3. Horizont: lockere Wolken weiter draußen und tiefer, ziehen langsam im Kreis
 *
 * Sicherheitsregel (config.view.clouds): Jeder einzelne Wolkenballen wird nach dem
 * Platzieren geprüft – inklusive seiner Schwebe-Bewegung. Er liegt entweder
 *   - außerhalb des Rahmens (+ clearance) UND mit seiner Oberkante unter maxTop, oder
 *   - als Wolkendecke komplett unter dem Brett (Oberkante unter underTop).
 * So ragt keine Wolke in Brett, Rahmen, Berge, Städte, Türme oder Badges.
 */
import * as THREE from 'three';
import { mulberry32 } from '../game/rng.js';
import { CONFIG } from '../game/config.js';
import { HALF } from './layout3d.js';

const RULES = CONFIG.view.clouds;
const FRAME_OUTER = HALF + 0.24;  // Außenkante des Holzrahmens (board.js: FRAME_W)
const BOB = 0.06;                 // max. Auf/Ab-Bewegung
const DRIFT = 0.12;               // max. seitliches Treiben
const FLAT = 0.6;                 // Wolkenballen sind abgeflacht (Höhe = 0.6 × Breite)

export function createClouds() {
  const rng = mulberry32(99);
  const group = new THREE.Group();
  group.name = 'clouds';
  const horizon = new THREE.Group(); // diese Schicht dreht sich langsam
  group.add(horizon);

  const near = [];  // { x, y, z, s, phase }
  const far = [];

  /** Ballen außerhalb des Rahmens: nach außen schieben und unter maxTop halten. */
  function keepOutside(p) {
    const reach = p.s + DRIFT + RULES.clearance;       // nötiger Abstand Mittelpunkt → Rahmen
    const outside = Math.max(Math.abs(p.x), Math.abs(p.z)) - FRAME_OUTER;
    if (outside < reach) {
      const k = (FRAME_OUTER + reach) / Math.max(Math.abs(p.x), Math.abs(p.z));
      p.x *= k;
      p.z *= k;
    }
    p.y = Math.min(p.y, RULES.maxTop - p.s * FLAT - BOB);
    return p;
  }

  /** Horizont-Ballen (drehen sich): Abstand zur Mitte groß genug für jede Drehlage. */
  function keepFar(p) {
    const need = Math.SQRT2 * (FRAME_OUTER + p.s + DRIFT + RULES.clearance);
    const r = Math.hypot(p.x, p.z);
    if (r < need) {
      p.x *= need / r;
      p.z *= need / r;
    }
    p.y = Math.min(p.y, RULES.maxTop - p.s * FLAT - BOB);
    return p;
  }

  /** Ballen der Wolkendecke: komplett unter dem Brett. */
  function keepUnder(p) {
    p.y = Math.min(p.y, RULES.underTop - p.s * FLAT - BOB);
    return p;
  }

  function addCloud(list, x, y, z, size, count, spread, rule) {
    const phase = rng() * 6;
    for (let k = 0; k < count; k++) {
      list.push(rule({
        x: x + (rng() - 0.5) * spread * size,
        y: y + (rng() - 0.4) * 0.45 * size,
        z: z + (rng() - 0.5) * spread * 0.65 * size,
        s: size * (0.5 + rng() * 0.55),
        phase,
      }));
    }
  }

  // 1) Kranz entlang der vier Brettkanten
  const edge = FRAME_OUTER + 0.9;
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 14; k++) {
      const t = (k / 13) * 2 - 1;
      const along = t * edge;
      const out = edge + rng() * 0.8;
      const [x, z] = side === 0 ? [along, -out] : side === 1 ? [along, out] : side === 2 ? [-out, along] : [out, along];
      addCloud(near, x, -0.6 - rng() * 0.5, z, 0.34 + rng() * 0.3, 6 + Math.floor(rng() * 3), 1.6, keepOutside);
    }
  }
  // 2) Wolkendecke unter dem Brett
  for (let k = 0; k < 24; k++) {
    addCloud(near, (rng() - 0.5) * 9, -1.0 - rng() * 0.8, (rng() - 0.5) * 9, 0.8 + rng() * 0.6, 5, 2, keepUnder);
  }
  // 3) Horizont (weit draußen, tief)
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2 + rng() * 0.2;
    const r = 7.5 + rng() * 4;
    addCloud(far, Math.cos(a) * r, -1.3 - rng() * 2.2, Math.sin(a) * r, 0.8 + rng() * 0.8, 6, 2, keepFar);
  }

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xb9c8dc,    // weiche, leicht bläuliche Schattenseiten (Tageslicht)
    emissiveIntensity: 0.55,
    roughness: 1,
    metalness: 0,
  });
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const nearMesh = new THREE.InstancedMesh(geo, material, near.length);
  const farMesh = new THREE.InstancedMesh(geo, material, far.length);
  for (const m of [nearMesh, farMesh]) {
    m.frustumCulled = false;
    m.raycast = () => {};
  }
  group.add(nearMesh);
  horizon.add(farMesh);

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();

  function place(mesh, list, t) {
    list.forEach((p, i) => {
      const bob = Math.sin(t * 0.4 + p.phase) * BOB;
      const drift = Math.sin(t * 0.15 + p.phase) * DRIFT;
      _p.set(p.x + drift, p.y + bob, p.z);
      _s.set(p.s, p.s * FLAT, p.s);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  function update(t) {
    horizon.rotation.y = t * 0.01;
    place(nearMesh, near, t);
    place(farMesh, far, t);
  }

  update(0);
  return { group, update, puffs: { near, far } };
}
