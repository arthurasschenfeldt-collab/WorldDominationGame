/*
 * Renderer, Szene und Licht (warmes Abendlicht, Miniatur-Stimmung).
 * Baut das Brett mit Landschaft, Monumenten, Markern (Helme/Zahlen/Zzz) und Auswahl.
 * Der Himmel-Verlauf kommt aus style.css – der Canvas ist transparent.
 */
import * as THREE from 'three';
import { createBoard } from './board.js';
import { createMapPainter } from './mapPainter.js';
import { createDecorations } from './decorations.js';
import { createMonuments } from './monuments.js';
import { createMarkers } from './markers.js';
import { createTerrain } from './terrain.js';
import { createClouds } from './clouds.js';

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} gen     Ergebnis von generateMap() (Formen der Gebiete)
 * @param {object} mapData state.map (Anker, Hauptstädte …)
 */
export function createScene(canvas, gen, mapData) {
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
  const terrain = createTerrain(gen, mapData);
  const painter = createMapPainter(gen, mapData, 1024, terrain);
  const board = createBoard(painter, terrain);
  scene.add(board.group);
  scene.add(board.shadow);

  board.group.add(createDecorations(gen, mapData, terrain));
  const monuments = createMonuments(mapData);
  board.group.add(monuments.group);
  const markers = createMarkers(mapData, monuments.capitalTop, terrain);
  board.group.add(markers.group);
  const clouds = createClouds();
  scene.add(clouds.group); // außerhalb des Bretts → schwebt nicht mit

  /** Pro Frame aufrufen (Zeit in Sekunden). */
  function update(timeSec) {
    board.update(timeSec);
    monuments.update(timeSec);
    markers.update(timeSec);
    clouds.update(timeSec);
  }

  return { renderer, scene, board, painter, markers, update };
}
