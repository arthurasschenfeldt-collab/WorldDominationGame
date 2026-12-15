/*
 * Geplante Befehle als geschwungene Pfeile auf der Karte (Planungsphase) und der
 * gerade ausgeführte Befehl (Ausführphase). Jeder Pfeil trägt eine kleine Zahl.
 *
 * API: createOrderArrows(mapData, terrain) → { group, set(list), update(t) }
 *   list = [{ from, to, troops, color, civ?, ghost? }]  ghost = blasser Rest einer Route (ohne Zahl)
 * Mit civ steht der Helm der ziehenden Truppen oben in der Pfeilmitte, die Zahl darüber.
 * Es gibt nur wenige Pfeile → einfache Einzel-Meshes, Neuaufbau nur bei set().
 */
import * as THREE from 'three';
import { TILE_TOP, uvToLocal } from './layout3d.js';
import { SPRITE_LAYER } from './markers.js';
import { HELMET_BUILDERS, helmetMaterial } from './helmets.js';

const HELMET_SCALE = 0.3;     // wie die Helme auf der Karte
const helmetGeo = {};          // je Zivilisation einmal gebaut

const LIFT = 0.06;       // Höhe über dem Gelände an den Enden
const ARC = 0.45;        // Bogenhöhe in der Mitte
const START_GAP = 0.22;  // Abstand vom Start-Anker (Helm)
const END_GAP = 0.3;     // Abstand vor dem Ziel-Anker
const SERIF = 'Georgia, "Times New Roman", serif';

/** Kleines Zahlen-Schild (Pergament, Rand in Pfeilfarbe). */
function labelTexture(text, color) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f3e7c8';
  ctx.strokeStyle = '#' + color.toString(16).padStart(6, '0');
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(6, 6, 116, 52, 26);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3b2614';
  ctx.font = `bold 34px ${SERIF}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOrderArrows(mapData, terrain) {
  const group = new THREE.Group();
  group.name = 'orderArrows';
  let items = [];

  /** 3D-Punkt am Anker eines Gebiets (auf dem Gelände). */
  function anchor(id) {
    const a = mapData.territories[id].anchor;
    const p = uvToLocal(a.u, a.v);
    return new THREE.Vector3(p.x, TILE_TOP + terrain.heightAt(a.u, a.v) + LIFT, p.z);
  }

  function clear() {
    for (const it of items) {
      it.tube.geometry.dispose();
      it.tube.material.dispose();
      it.head.geometry.dispose();
      it.head.material.dispose();
      it.label.material.map.dispose();
      it.label.material.dispose();
      // Helm-Geometrie wird geteilt (helmetGeo) und nicht entsorgt
    }
    group.clear();
    items = [];
  }

  /** Pfeile neu setzen. */
  function set(list) {
    clear();
    for (const o of list) {
      const a = anchor(o.from);
      const b = anchor(o.to);
      const dir = b.clone().sub(a).setY(0).normalize();
      const start = a.clone().addScaledVector(dir, START_GAP);
      const end = b.clone().addScaledVector(dir, -END_GAP);
      const mid = start.clone().lerp(end, 0.5);
      mid.y = Math.max(start.y, end.y) + ARC;
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const color = new THREE.Color(o.color);
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, emissive: color, emissiveIntensity: 0.25 });
      if (o.ghost) { mat.transparent = true; mat.opacity = 0.6; mat.depthWrite = false; }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, o.ghost ? 0.03 : 0.04, 8), mat);
      // Pfeilspitze in Flugrichtung am Ende
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 12), mat.clone());
      const tangent = curve.getTangent(1);
      head.position.copy(end).addScaledVector(tangent, 0.06);
      head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      const label = new THREE.Sprite(new THREE.SpriteMaterial({
        map: labelTexture(o.ghost ? '' : String(o.troops), o.color), depthTest: false, transparent: true,
      }));
      label.visible = !o.ghost;
      label.renderOrder = 5;
      label.layers.set(SPRITE_LAYER);
      const top = curve.getPoint(0.5);
      label.position.copy(top).add(new THREE.Vector3(0, 0.1, 0));
      label.scale.set(0.44, 0.22, 1);
      if (o.civ && !o.ghost) {
        // Helm der ziehenden Truppen steht oben auf dem Pfeilbogen, die Zahl schwebt darüber
        helmetGeo[o.civ] ??= HELMET_BUILDERS[o.civ]();
        const helmet = new THREE.Mesh(helmetGeo[o.civ], helmetMaterial);
        helmet.scale.setScalar(HELMET_SCALE);
        helmet.position.copy(top).add(new THREE.Vector3(0, 0.02, 0));
        helmet.rotation.y = Math.atan2(end.x - start.x, end.z - start.z);
        helmet.castShadow = true;
        helmet.raycast = () => {};
        group.add(helmet);
        label.position.copy(top).add(new THREE.Vector3(0, 0.42, 0));
      }
      for (const m of [tube, head]) { m.castShadow = !o.ghost; m.raycast = () => {}; }
      group.add(tube, head, label);
      items.push({ tube, head, label, phase: items.length * 0.7 });
    }
  }

  /** Leichtes Pulsieren, damit die Pfeile lebendig wirken. */
  function update(t) {
    for (const it of items) {
      const k = 0.25 + 0.2 * Math.sin(t * 3 + it.phase);
      it.tube.material.emissiveIntensity = k;
      it.head.material.emissiveIntensity = k;
    }
  }

  return { group, set, update };
}
