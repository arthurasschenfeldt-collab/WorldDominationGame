/*
 * Animationen der Ausführphase:
 *   march(from, to, civ, troops, sec)   Helm marschiert in kleinen Sprüngen zum Ziel
 *   battle(from, to, attacker, defender, text, sec)
 *                                      zwei Helme „hauen sich auf den Kopf“, Staubwölkchen,
 *                                      danach steigt das Ergebnis auf (z. B. „−4 / −2“)
 *   flash(to, color, sec)               Farbring bei Eroberung
 *   toast(id, text, color, sec)         Text, der über einem Gebiet aufsteigt
 * Jede Animation hat eine feste Dauer; update(t) treibt alle an.
 * Helm-Geometrien werden einmal je Zivilisation gebaut und wiederverwendet.
 */
import * as THREE from 'three';
import { TILE_TOP, uvToLocal } from './layout3d.js';
import { SPRITE_LAYER } from './markers.js';
import { HELMET_BUILDERS, helmetMaterial } from './helmets.js';

const HELMET_SCALE = 0.34;
const SERIF = 'Georgia, "Times New Roman", serif';
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

function textTexture(text, color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 80;
  const ctx = c.getContext('2d');
  ctx.font = `bold 46px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#f6ecd2';
  ctx.strokeText(text, 128, 42);
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBattleFx(mapData, terrain) {
  const group = new THREE.Group();
  group.name = 'battleFx';
  const geoCache = {};
  const fx = []; // { start, dur, tick(k), dispose() }
  let now = 0;

  const helmetGeo = (civ) => (geoCache[civ] ??= HELMET_BUILDERS[civ || 'neutral']());
  function anchor(id) {
    const a = mapData.territories[id].anchor;
    const p = uvToLocal(a.u, a.v);
    return new THREE.Vector3(p.x, TILE_TOP + terrain.heightAt(a.u, a.v), p.z);
  }
  function helmet(civ) {
    const m = new THREE.Mesh(helmetGeo(civ), helmetMaterial);
    m.scale.setScalar(HELMET_SCALE);
    m.castShadow = true;
    m.raycast = () => {};
    group.add(m);
    return m;
  }
  function textSprite(text, color, w = 0.7) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(text, color), depthTest: false, transparent: true }));
    s.layers.set(SPRITE_LAYER);
    s.renderOrder = 8;
    s.scale.set(w, w * 80 / 256, 1);
    group.add(s);
    return s;
  }
  const disposeSprite = (s) => { group.remove(s); s.material.map.dispose(); s.material.dispose(); };
  function add(dur, tick, dispose) {
    fx.push({ start: now, dur, tick, dispose });
    tick(0);
  }

  /** Helm marschiert von → nach (kleine Sprünge), mit Truppenzahl darüber. */
  function march(from, to, civ, troops, sec) {
    const a = anchor(from);
    const b = anchor(to);
    const m = helmet(civ);
    const label = textSprite(String(troops), '#3b2614', 0.5);
    const yaw = Math.atan2(b.x - a.x, b.z - a.z);
    add(sec, (k) => {
      const e = ease(k);
      const hop = Math.abs(Math.sin(k * Math.PI * 4)) * 0.12;
      m.position.lerpVectors(a, b, e);
      m.position.y += 0.15 + hop + Math.sin(e * Math.PI) * 0.25;
      m.rotation.set(0, yaw, Math.sin(k * Math.PI * 8) * 0.12);
      label.position.copy(m.position).add(new THREE.Vector3(0, 0.38, 0));
      label.material.opacity = Math.min(1, (1 - k) * 4);
    }, () => { group.remove(m); disposeSprite(label); });
  }

  /** Zwei Helme stoßen am Ziel zusammen, danach steigt das Ergebnis auf. */
  function battle(from, to, attacker, defender, text, sec) {
    const c = anchor(to);
    const dir = anchor(from).sub(c).setY(0).normalize(); // Angreifer steht auf seiner Seite
    const yaw = Math.atan2(dir.x, dir.z);
    const ma = helmet(attacker);
    const md = helmet(defender);
    const dust = [];
    for (let i = 0; i < 6; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xd8c8a4, transparent: true, opacity: 0.8, roughness: 1 }));
      d.raycast = () => {};
      group.add(d);
      dust.push({ d, a: (i / 6) * Math.PI * 2 });
    }
    const result = textSprite(text, '#7a1410', 0.8);
    add(sec, (k) => {
      // 0 … 0.65: Kopfnüsse (3 Stöße), danach Ergebnis
      const fightK = Math.min(1, k / 0.65);
      const bonk = Math.max(0, Math.sin(fightK * Math.PI * 6)) * (1 - fightK * 0.3);
      const gap = 0.24 - bonk * 0.13;
      const show = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      for (const [m, side] of [[ma, 1], [md, -1]]) {
        m.position.set(c.x + dir.x * side * gap, c.y + 0.85 + bonk * 0.05, c.z + dir.z * side * gap);
        m.rotation.set(side * bonk * 0.5, yaw + (side > 0 ? Math.PI : 0), 0, 'YXZ');
        m.scale.setScalar(HELMET_SCALE * 1.2 * Math.max(0.001, show));
      }
      for (const p of dust) {
        const r = 0.12 + fightK * 0.25;
        p.d.position.set(c.x + Math.cos(p.a + k * 3) * r, c.y + 0.7 + fightK * 0.2, c.z + Math.sin(p.a + k * 3) * r);
        p.d.material.opacity = 0.7 * bonk;
      }
      result.material.opacity = k < 0.55 ? 0 : Math.min(1, (k - 0.55) * 6) * (k > 0.9 ? (1 - k) * 10 : 1);
      result.position.set(c.x, c.y + 1.1 + Math.max(0, k - 0.55) * 0.4, c.z);
    }, () => {
      group.remove(ma, md);
      for (const p of dust) { group.remove(p.d); p.d.geometry.dispose(); p.d.material.dispose(); }
      disposeSprite(result);
    });
  }

  /** Farbring, der sich ausbreitet (Eroberung). */
  function flash(to, color, sec) {
    const c = anchor(to);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.22, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    ring.position.set(c.x, c.y + 0.04, c.z);
    ring.raycast = () => {};
    group.add(ring);
    add(sec, (k) => {
      ring.scale.setScalar(1 + k * 3);
      ring.material.opacity = 0.9 * (1 - k);
    }, () => { group.remove(ring); ring.geometry.dispose(); ring.material.dispose(); });
  }

  /** Text steigt über einem Gebiet auf (z. B. „+2“ oder „Rückzug“). */
  function toast(id, text, color, sec) {
    const c = anchor(id);
    const s = textSprite(text, color, 0.75);
    add(sec, (k) => {
      s.position.set(c.x, c.y + 0.7 + k * 0.4, c.z);
      s.material.opacity = k < 0.8 ? 1 : (1 - k) * 5;
    }, () => disposeSprite(s));
  }

  function update(t) {
    now = t;
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      const k = (t - f.start) / f.dur;
      if (k >= 1) { f.dispose(); fx.splice(i, 1); } else f.tick(Math.max(0, k));
    }
  }

  /** Alle laufenden Animationen sofort beenden (z. B. „Überspringen“). */
  function clear() {
    for (const f of fx) f.dispose();
    fx.length = 0;
  }

  return { group, march, battle, flash, toast, update, clear };
}
