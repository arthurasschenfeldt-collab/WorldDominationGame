/*
 * Sichtbare Auswahl: leuchtender, pulsierender Rahmen um das angetippte Feld.
 * (Das Anheben/Aufhellen des Feldes selbst macht board.setHighlight.)
 */
import * as THREE from 'three';
import { TILE_TOP, tileCenter } from './layout3d.js';

/** Quadratischer Rahmen: Ring mit 4 Segmenten, um 45° gedreht. */
function squareRing(innerHalf, outerHalf) {
  const g = new THREE.RingGeometry(innerHalf * Math.SQRT2, outerHalf * Math.SQRT2, 4, 1);
  g.rotateZ(Math.PI / 4);
  g.rotateX(-Math.PI / 2);
  return g;
}

export function createSelection(gridSize) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfff1b8,
    transparent: true,
    opacity: 0.9,
    depthTest: false,   // immer sichtbar, auch hinter Häusern
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(squareRing(0.43, 0.5), mat);
  ring.renderOrder = 5;
  ring.visible = false;
  ring.name = 'selection';

  /** Feld auswählen (null = Auswahl aufheben). */
  function select(id) {
    if (id === null) {
      ring.visible = false;
      return;
    }
    const c = tileCenter(id % gridSize, Math.floor(id / gridSize), gridSize);
    ring.position.set(c.x, TILE_TOP + 0.03, c.z);
    ring.visible = true;
  }

  function update(t) {
    if (!ring.visible) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    mat.opacity = 0.55 + pulse * 0.4;
    const s = 1 + pulse * 0.03;
    ring.scale.set(s, 1, s);
  }

  // Raycast soll den Rahmen ignorieren
  ring.raycast = () => {};

  return { object: ring, select, update };
}
