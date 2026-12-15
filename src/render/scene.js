/*
 * Renderer, Szene und Licht (warmes Abendlicht, Miniatur-Stimmung).
 * Baut das Brett mit Landschaft, Monumenten, Markern (Helme/Zahlen/Zzz) und Auswahl.
 * Der Himmel-Verlauf kommt aus style.css – der Canvas ist transparent.
 */
import * as THREE from 'three';
import { createBoard } from './board.js';
import { createDecorations, tileBaseColor } from './decorations.js';
import { createMonuments } from './monuments.js';
import { createMarkers } from './markers.js';
import { createSelection } from './selection.js';

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ gridSize: number, tiles: Array }} layout aus createMapLayout()
 */
export function createScene(canvas, layout) {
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
  scene.add(new THREE.HemisphereLight(0xc4d4ff, 0x7a5a3e, 1.15));

  // Warme, tief stehende Abendsonne – wirft die Schatten der Gebäude
  const sun = new THREE.DirectionalLight(0xffc98f, 2.7);
  sun.position.set(-7, 8, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -6;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 30;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.015;
  scene.add(sun);

  // Kühles Gegenlicht, damit die Schattenseiten nicht schwarz werden
  const rim = new THREE.DirectionalLight(0x8ea4ff, 0.6);
  rim.position.set(6, 4, -7);
  scene.add(rim);

  // --- Brett & Inhalt ----------------------------------------------------------
  const n = layout.gridSize;
  const colors = layout.tiles.map((t) => tileBaseColor(t, n));
  const board = createBoard(n, colors);
  scene.add(board.group);
  scene.add(board.shadow);

  board.group.add(createDecorations(layout));
  const monuments = createMonuments(n);
  board.group.add(monuments.group);
  const markers = createMarkers(n, monuments.capitalTop);
  board.group.add(markers.group);
  const selection = createSelection(n);
  board.group.add(selection.object);

  /** Pro Frame aufrufen (Zeit in Sekunden). */
  function update(timeSec) {
    board.update(timeSec);
    monuments.update(timeSec);
    markers.update(timeSec);
    selection.update(timeSec);
  }

  return { renderer, scene, board, markers, selection, update };
}
