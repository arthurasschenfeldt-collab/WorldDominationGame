/*
 * Wolken rund um und unter dem schwebenden Brett (rein atmosphärisch).
 *
 * Drei Schichten aus weichen Wolkenballen (ein einziges InstancedMesh):
 *   1. Kranz: dichte Wolken direkt um den Rahmen, knapp unter der Kartenkante
 *      → das Brett „sitzt“ in den Wolken, die Karte bleibt frei.
 *   2. Unterseite: eine Wolkendecke unter dem Brett.
 *   3. Horizont: lockere Wolken weiter draußen und tiefer, ziehen langsam im Kreis.
 * Dazu weiche Nebelschwaden (Sprites), die über den Rändern treiben.
 * Leichte Animation: Wippen und langsames Ziehen.
 */
import * as THREE from 'three';
import { mulberry32 } from '../game/rng.js';
import { HALF } from './layout3d.js';

function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  // mehrere weiche Kleckse → wolkige statt runde Form
  for (const [x, y, r, a] of [[64, 70, 56, 0.5], [40, 64, 34, 0.35], [90, 62, 36, 0.35], [62, 46, 30, 0.3]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    g.addColorStop(1, 'rgba(250, 252, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClouds() {
  const rng = mulberry32(99);
  const group = new THREE.Group();
  group.name = 'clouds';
  const horizon = new THREE.Group(); // diese Schicht dreht sich langsam
  group.add(horizon);

  const puffs = []; // { cloud, dx, dy, dz, s }
  const layers = { near: [], under: [], far: [] };

  function addCloud(layer, x, y, z, size, count) {
    const cloud = { x, y, z, phase: rng() * 6, layer };
    const spread = layer === 'near' ? 1.3 : 2; // Kranz kompakter → bleibt außerhalb des Bretts
    for (let k = 0; k < count; k++) {
      puffs.push({
        cloud,
        dx: (rng() - 0.5) * spread * size,
        dy: (rng() - 0.4) * 0.45 * size,
        dz: (rng() - 0.5) * 1.3 * size,
        s: size * (0.5 + rng() * 0.55),
      });
    }
    layers[layer].push(cloud);
  }

  // 1) Kranz entlang der vier Brettkanten (außerhalb des Rahmens)
  const edge = HALF + 0.85; // weit genug außen, damit keine Wolke über dem Brett liegt
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < 14; k++) {
      const t = (k / 13) * 2 - 1;              // −1 … 1 entlang der Kante
      const along = t * (edge - 0.2);
      const out = edge + rng() * 0.7;
      const [x, z] = side === 0 ? [along, -out] : side === 1 ? [along, out] : side === 2 ? [-out, along] : [out, along];
      addCloud('near', x, -0.55 - rng() * 0.5, z, 0.32 + rng() * 0.28, 6 + Math.floor(rng() * 3));
    }
  }
  // 2) Wolkendecke unter dem Brett
  for (let k = 0; k < 22; k++) {
    addCloud('under', (rng() - 0.5) * 9, -0.9 - rng() * 0.8, (rng() - 0.5) * 9, 0.8 + rng() * 0.6, 5);
  }
  // 3) Horizont
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2 + rng() * 0.2;
    const r = 7.5 + rng() * 4;
    addCloud('far', Math.cos(a) * r, -1.2 - rng() * 2.2, Math.sin(a) * r, 0.8 + rng() * 0.8, 6);
  }

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xb9c8dc,    // weiche, leicht bläuliche Schattenseiten (Tageslicht)
    emissiveIntensity: 0.55,
    roughness: 1,
    metalness: 0,
  });
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const nearPuffs = puffs.filter((p) => p.cloud.layer !== 'far');
  const farPuffs = puffs.filter((p) => p.cloud.layer === 'far');
  const nearMesh = new THREE.InstancedMesh(geo, material, nearPuffs.length);
  const farMesh = new THREE.InstancedMesh(geo, material, farPuffs.length);
  for (const m of [nearMesh, farMesh]) {
    m.frustumCulled = false;
    m.raycast = () => {};
  }
  group.add(nearMesh);
  horizon.add(farMesh);

  // Nebelschwaden über den Rändern
  const tex = softTexture();
  const mists = [];
  for (let k = 0; k < 34; k++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
    const a = rng() * Math.PI * 2;
    // auf einem Quadrat-Ring um das Brett verteilen
    const r = (HALF + 0.9 + rng() * 2.5) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const s = 2.2 + rng() * 2.5;
    sprite.scale.set(s * 1.7, s, 1);
    sprite.position.set(Math.cos(a) * r, -0.5 - rng() * 1.6, Math.sin(a) * r);
    sprite.raycast = () => {};
    group.add(sprite);
    mists.push({ sprite, phase: rng() * 6, baseY: sprite.position.y, baseX: sprite.position.x });
  }

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();

  function place(mesh, list, t) {
    list.forEach((p, i) => {
      const c = p.cloud;
      const bob = Math.sin(t * 0.4 + c.phase) * 0.06;
      const drift = Math.sin(t * 0.15 + c.phase) * 0.12;
      _p.set(c.x + p.dx + drift, c.y + p.dy + bob, c.z + p.dz);
      _s.set(p.s, p.s * 0.6, p.s);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  function update(t) {
    horizon.rotation.y = t * 0.01;
    place(nearMesh, nearPuffs, t);
    place(farMesh, farPuffs, t);
    for (const m of mists) {
      m.sprite.position.y = m.baseY + Math.sin(t * 0.25 + m.phase) * 0.12;
      m.sprite.position.x = m.baseX + Math.sin(t * 0.1 + m.phase) * 0.25;
      m.sprite.material.opacity = 0.65 + Math.sin(t * 0.35 + m.phase) * 0.25;
    }
  }

  update(0);
  return { group, update };
}
