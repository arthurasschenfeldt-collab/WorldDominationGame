/*
 * Erkennt kurzes Antippen (Tap) auf dem Spielfeld und findet das Feld darunter.
 *
 * Ein Tap zählt nur, wenn:
 *   - genau 1 Finger/Maustaste beteiligt war (kein Pinch/Drehen),
 *   - der Finger sich kaum bewegt hat (≤ TAP_MOVE_PX),
 *   - die Berührung kurz war (≤ TAP_MAX_MS).
 * Dadurch bleiben Verschieben (1 Finger ziehen) und Zoomen (2 Finger) ungestört.
 */
import * as THREE from 'three';
import { localToUv, TILE_TOP } from '../render/layout3d.js';
import { CONFIG } from '../game/config.js';

// Schwellen aus config.js (view.touch): Tap ↔ Ziehen
const TAP_MOVE_PX = CONFIG.view.touch.tapMovePx;
const TAP_MAX_MS = CONFIG.view.touch.tapMaxMs;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {() => THREE.Camera} getCamera
 * @param {THREE.Object3D} boardGroup Gruppe des Bretts (alles darin ist antippbar)
 * @param {(u:number, v:number) => number|null} idAt Gebiet an einer Kartenstelle
 * @param {(territoryId: number|null) => void} onTap null = daneben getippt
 */
export function createTapPicker(canvas, getCamera, boardGroup, idAt, onTap) {
  const active = new Map(); // pointerId → Startpunkt
  let gesture = null;       // {x, y, time, moved, multi}

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    active.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (active.size === 1) {
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, time: performance.now(), moved: false, multi: false };
    } else if (gesture) {
      gesture.multi = true; // zweiter Finger → kein Tap mehr
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    if (Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > TAP_MOVE_PX) gesture.moved = true;
  });

  const end = (e, cancelled) => {
    active.delete(e.pointerId);
    if (!gesture) return;
    if (e.pointerId === gesture.id) {
      const isTap = !cancelled && !gesture.moved && !gesture.multi
        && performance.now() - gesture.time <= TAP_MAX_MS;
      if (isTap) onTap(pick(e.clientX, e.clientY));
    }
    if (active.size === 0) gesture = null;
  };
  canvas.addEventListener('pointerup', (e) => end(e, false));
  canvas.addEventListener('pointercancel', (e) => end(e, true));

  // --- Raycast: welcher Teil des Bretts liegt unter dem Finger? -------------
  const raycaster = new THREE.Raycaster(); // sieht nur Ebene 0 → Sprites werden ignoriert
  const ndc = new THREE.Vector2();
  const local = new THREE.Vector3();
  const plane = new THREE.Plane();
  const up = new THREE.Vector3(0, 1, 0);

  function pick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, getCamera());
    const hits = raycaster.intersectObject(boardGroup, true);
    for (const hit of hits) {
      local.copy(hit.point);
      boardGroup.worldToLocal(local);
      if (local.y < -0.05) continue;          // Seitenwand des Sockels → ignorieren
      const { u, v } = localToUv(local.x, local.z);
      const id = idAt(u, v);
      if (id !== null) return id;
    }
    // Rückfall: Strahl mit der Kartenebene schneiden. Fängt Grenzfälle ab, in denen
    // ein Strahl exakt entlang einer Dreieckskante des Geländes läuft und nichts trifft.
    plane.set(up, -(boardGroup.position.y + TILE_TOP));
    if (raycaster.ray.intersectPlane(plane, local)) {
      boardGroup.worldToLocal(local);
      const { u, v } = localToUv(local.x, local.z);
      return idAt(u, v);
    }
    return null;
  }

  return { pick }; // auch für Drag & Drop (Gebiet unter dem Finger)
}
