/*
 * Renderer, Szene und Licht (warmes Abendlicht, Miniatur-Stimmung).
 * Baut das Brett mit Landschaft, Monumenten, Markern (Helme/Zahlen/Zzz) und Auswahl.
 * Der Himmel-Verlauf kommt aus style.css – der Canvas ist transparent.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBoard } from './board.js';
import { CONFIG } from '../game/config.js';
import { createMapPainter } from './mapPainter.js';
import { createDecorations } from './decorations.js';
import { createCapitalWalls } from './capitalWalls.js';
import { createOrderArrows } from './orderArrows.js';
import { createBattleFx } from './battleFx.js';
import { createMonuments } from './monuments.js';
import { createMarkers } from './markers.js';
import { createTerrain } from './terrain.js';
import { createSurroundings } from './surroundings.js';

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
  const L = CONFIG.view.light;
  renderer.toneMappingExposure = L.exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();

  // Dezente Umgebungsspiegelung (Metall wirkt echt, aber matt statt Plastik-Glanz)
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = L.envIntensity;
  pmrem.dispose();

  // --- Licht ---------------------------------------------------------------
  // Himmel/Boden-Umgebungslicht: hellblau von oben, warm von unten
  scene.add(new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemiIntensity));

  // Warme Tagessonne – wirft weiche Schatten der Gebäude
  const sun = new THREE.DirectionalLight(L.sunColor, L.sunIntensity);
  sun.position.set(-6, 10, 5);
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
  sun.shadow.radius = 3; // weichere Schattenkanten
  scene.add(sun);

  // Kühles Gegenlicht, damit die Schattenseiten nicht schwarz werden
  const rim = new THREE.DirectionalLight(L.fillColor, L.fillIntensity);
  rim.position.set(6, 4, -7);
  scene.add(rim);

  // --- Brett & Inhalt ----------------------------------------------------------
  const terrain = createTerrain(gen, mapData);
  const painter = createMapPainter(gen, mapData, 1024, terrain);
  const board = createBoard(painter, terrain);
  scene.add(board.group);

  const decorations = createDecorations(gen, mapData, terrain);
  board.group.add(decorations.group);
  const capitalWalls = createCapitalWalls(gen, mapData); // animierte Mauer mit 20 Wächtern
  board.group.add(capitalWalls.group);
  const monuments = createMonuments(mapData);
  board.group.add(monuments.group);
  const markers = createMarkers(mapData, monuments.capitalTop, terrain);
  board.group.add(markers.group);
  const arrows = createOrderArrows(mapData, terrain);   // geplante Befehle als Pfeile
  board.group.add(arrows.group);
  const fx = createBattleFx(mapData, terrain);          // Marsch-, Kampf- und Eroberungs-Animationen
  board.group.add(fx.group);
  const surroundings = createSurroundings(scene); // unerkundetes Land rund um die Karte + Ferndunst
  scene.add(surroundings.group);

  /** Pro Frame aufrufen (Zeit in Sekunden). */
  function update(timeSec) {
    board.update(timeSec);
    monuments.update(timeSec);
    markers.update(timeSec);
    surroundings.update(timeSec);
    capitalWalls.update(timeSec);
    arrows.update(timeSec);
    fx.update(timeSec);
  }

  return { renderer, scene, board, painter, markers, decorations, capitalWalls, surroundings, arrows, fx, update };
}
