/*
 * Einstiegspunkt: verbindet Konfiguration, 3D-Szene, Kamera und HUD.
 * Meilenstein 1: nur das schwebende Diorama-Brett mit Touch-Kamera.
 */
import { CONFIG } from './game/config.js';
import { createScene } from './render/scene.js';
import { createCameraRig } from './render/camera.js';

const HINT_VISIBLE_MS = 6000;

function start() {
  const canvas = document.getElementById('game-canvas');

  let view;
  try {
    view = createScene(canvas, { gridSize: CONFIG.gridSize });
  } catch (err) {
    window.showGameError?.('3D-Grafik (WebGL) konnte nicht gestartet werden: ' + err.message);
    return;
  }
  const { renderer, scene, board, update: updateScene } = view;
  const rig = createCameraRig(canvas, board.size);

  // --- Größe an Bildschirm / Drehung anpassen -------------------------------
  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false); // false: CSS-Größe bleibt bei 100 %
    rig.resize(w, h);
  }
  window.addEventListener('resize', resize);
  window.visualViewport?.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize();
  rig.resetView();

  // --- Mobile Safari: Seiten-Zoom per Geste zusätzlich unterbinden ----------
  for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
    document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  }
  document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

  // --- HUD ------------------------------------------------------------------
  document.getElementById('btn-reset-view')?.addEventListener('click', () => rig.resetView());
  const hint = document.getElementById('hud-hint');
  setTimeout(() => hint?.classList.add('is-hidden'), HINT_VISIBLE_MS);

  // --- Render-Schleife ------------------------------------------------------
  const startTime = performance.now();
  renderer.setAnimationLoop(() => {
    const t = (performance.now() - startTime) / 1000;
    updateScene(t);
    rig.update();
    renderer.render(scene, rig.camera);
  });

  window.__gameStarted = true; // Signal an den Fehler-Banner-Wächter
}

start();
