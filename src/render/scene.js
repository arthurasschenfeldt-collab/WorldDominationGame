/*
 * Renderer, Szene und Licht (warmes Abendlicht, Miniatur-Stimmung).
 * Der Himmel-Verlauf kommt aus style.css – der Canvas ist transparent.
 */
import * as THREE from 'three';
import { createBoard } from './board.js';

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ gridSize: number }} options
 */
export function createScene(canvas, { gridSize }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,                 // transparenter Hintergrund → CSS-Verlauf sichtbar
    powerPreference: 'high-performance',
  });
  // Auf Retina-Geräten max. 2-fache Auflösung (schont Akku & Grafikchip)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();

  // --- Licht ---------------------------------------------------------------
  // Himmel/Boden-Umgebungslicht: kühles Blau von oben, warmes Erdbraun von unten
  scene.add(new THREE.HemisphereLight(0xbcd0ff, 0x6b4a33, 1.1));

  // Warme, tief stehende Abendsonne (wirft Schatten – wichtig ab Meilenstein 2)
  const sun = new THREE.DirectionalLight(0xffc98f, 2.6);
  sun.position.set(-7, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 30;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  // Kühles Gegenlicht, damit die Schattenseiten nicht schwarz werden
  const rim = new THREE.DirectionalLight(0x8ea4ff, 0.6);
  rim.position.set(6, 4, -7);
  scene.add(rim);

  // --- Brett ---------------------------------------------------------------
  const board = createBoard(gridSize);
  scene.add(board.group);
  scene.add(board.shadow);

  /** Pro Frame aufrufen (Zeit in Sekunden). */
  function update(timeSec) {
    board.update(timeSec);
  }

  return { renderer, scene, board, update };
}
