/*
 * Wolken-Horizont rund um das schwebende Brett (rein atmosphärisch).
 *
 *   - Wolkenballen: weiche, leicht abgeflachte Kugeln, zu Wolken gruppiert
 *     (ein einziges InstancedMesh), ringförmig um und unter dem Brett.
 *   - Nebelschwaden: große, halbtransparente Sprites, die langsam treiben.
 *   - Alles liegt außerhalb der Karte und unterhalb ihrer Kante, damit das
 *     Spielbrett klar abgegrenzt bleibt. Leichte Animation (Drehen, Wippen).
 */
import * as THREE from 'three';
import { mulberry32 } from '../game/rng.js';

const CLOUDS = 30;
const MIST = 22;

function mistTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255, 246, 240, 0.55)');
  g.addColorStop(0.5, 'rgba(255, 240, 232, 0.22)');
  g.addColorStop(1, 'rgba(255, 240, 232, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createClouds() {
  const rng = mulberry32(99);
  const group = new THREE.Group();
  group.name = 'clouds';

  // --- Wolkenballen -----------------------------------------------------------
  const puffs = [];
  const clouds = [];
  for (let c = 0; c < CLOUDS; c++) {
    const a = (c / CLOUDS) * Math.PI * 2 + rng() * 0.18;
    const r = 5.8 + rng() * 3.6;
    const y = -0.9 - rng() * 2.4;
    const size = 0.55 + rng() * 0.6;
    const cloud = { x: Math.cos(a) * r, y, z: Math.sin(a) * r, phase: rng() * 6, first: puffs.length, count: 0 };
    const n = 5 + Math.floor(rng() * 4);
    for (let k = 0; k < n; k++) {
      puffs.push({
        cloud,
        dx: (rng() - 0.5) * 2.2 * size,
        dy: (rng() - 0.3) * 0.5 * size,
        dz: (rng() - 0.5) * 1.2 * size,
        s: size * (0.45 + rng() * 0.55),
      });
      cloud.count++;
    }
    clouds.push(cloud);
  }

  const mat = new THREE.MeshStandardMaterial({
    color: 0xfff6ef,
    emissive: 0x6d5a78,
    emissiveIntensity: 0.35,
    roughness: 1,
    metalness: 0,
  });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mat, puffs.length);
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  group.add(mesh);

  // --- Nebelschwaden ------------------------------------------------------------
  const tex = mistTexture();
  const mists = [];
  for (let k = 0; k < MIST; k++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
    const a = rng() * Math.PI * 2;
    const r = 5 + rng() * 5;
    const s = 3.5 + rng() * 3;
    sprite.scale.set(s * 1.8, s, 1);
    sprite.position.set(Math.cos(a) * r, -0.8 - rng() * 2.6, Math.sin(a) * r);
    sprite.raycast = () => {};
    group.add(sprite);
    mists.push({ sprite, a, r, phase: rng() * 6, baseY: sprite.position.y });
  }

  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();

  function update(t) {
    group.rotation.y = t * 0.012; // ganz langsames Ziehen der Wolken
    puffs.forEach((p, i) => {
      const c = p.cloud;
      const bob = Math.sin(t * 0.4 + c.phase) * 0.08;
      _p.set(c.x + p.dx, c.y + p.dy + bob, c.z + p.dz);
      _s.set(p.s, p.s * 0.62, p.s);
      _m.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    for (const m of mists) {
      m.sprite.position.y = m.baseY + Math.sin(t * 0.25 + m.phase) * 0.15;
      m.sprite.material.opacity = 0.7 + Math.sin(t * 0.35 + m.phase) * 0.25;
    }
  }

  update(0);
  return { group, update };
}
