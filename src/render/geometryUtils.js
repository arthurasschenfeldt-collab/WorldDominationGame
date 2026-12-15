/*
 * Hilfsfunktionen, um Modelle aus einfachen Grundformen zu bauen.
 *
 * Idee: Ein Modell (Haus, Baum, Helm, Monument) besteht aus vielen Teilen.
 * mergeParts() verschmilzt alle Teile zu EINER Geometrie mit Farben pro Ecke.
 * Dadurch braucht jedes Modell nur einen Zeichenaufruf – und wiederkehrende
 * Modelle lassen sich als InstancedMesh hundertfach billig zeichnen.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/**
 * Ein Teil eines Modells.
 * @param {THREE.BufferGeometry} geometry Grundform
 * @param {number} color Farbe als Hex (z. B. 0xff0000)
 * @param {object} t Verschiebung/Drehung/Skalierung: x,y,z, rx,ry,rz, s oder sx,sy,sz
 */
export function part(geometry, color, t = {}) {
  return { geometry, color, t };
}

/** Verschmilzt Teile zu einer Geometrie mit Vertex-Farben. */
export function mergeParts(parts) {
  const list = parts.map(({ geometry, color, t }) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    _e.set(t.rx || 0, t.ry || 0, t.rz || 0);
    _q.setFromEuler(_e);
    _p.set(t.x || 0, t.y || 0, t.z || 0);
    const s = t.s ?? 1;
    _s.set(t.sx ?? s, t.sy ?? s, t.sz ?? s);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);

    _c.setHex(color);
    const count = g.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = _c.r;
      colors[i * 3 + 1] = _c.g;
      colors[i * 3 + 2] = _c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const merged = mergeGeometries(list, false);
  merged.computeBoundingSphere();
  return merged;
}

// ---- Häufige Grundformen ------------------------------------------------

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rTop, rBottom, h, seg = 10) => new THREE.CylinderGeometry(rTop, rBottom, h, seg);
export const sphere = (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);
export const hemisphere = (r, w = 14, h = 7) =>
  new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, Math.PI / 2);
export const ico = (r) => new THREE.IcosahedronGeometry(r, 0);
export const cone = (r, h, seg = 10) => new THREE.ConeGeometry(r, h, seg);

/** Kasten mit feiner Fase an den Kanten (wirkt weniger klotzig). */
export const bevelBox = (w, h, d, r = Math.min(w, h, d) * 0.12) => new RoundedBoxGeometry(w, h, d, 1, r);

/**
 * Drehkörper aus einem Profil [[radius, höhe], …] (von unten nach oben).
 * Ideal für Helme, Türme, Zypressen, Vasen – glatte, elegante Formen.
 */
export const lathe = (profile, seg = 16) =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);

/** Pyramide mit quadratischer Grundfläche (Kantenlänge side), Spitze oben, Basis bei y = 0. */
export function pyramid(side, h) {
  const g = new THREE.ConeGeometry(side / Math.SQRT2, h, 4);
  g.rotateY(Math.PI / 4);
  g.translate(0, h / 2, 0);
  return g;
}

/** Satteldach: Breite w (x), Höhe h, Länge d (z, Firstrichtung). Unterkante bei y = 0. */
export function gableRoof(w, h, d) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
  g.translate(0, 0, -d / 2);
  return g;
}

/** Dünnes Dreieck (z. B. Segel), in der x-y-Ebene. */
export function triangle(w, h, thickness = 0.004) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(w, 0);
  shape.lineTo(0, h);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  g.translate(0, 0, -thickness / 2);
  return g;
}

/** Gemeinsames Material für alle Modelle mit Vertex-Farben. */
export const vertexColorMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.95, // matt wie bemaltes Holz/Stein im Modellbau
  metalness: 0,
});
