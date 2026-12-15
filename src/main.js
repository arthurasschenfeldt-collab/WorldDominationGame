/*
 * Einstiegspunkt: verbindet Konfiguration, Zustand, 3D-Szene, Kamera und HUD.
 * Meilenstein 2: Karte mit Zivilisationen, Monumenten, Helmen, Schlafsymbol,
 * Antippen von Feldern und Vorschau-Panel (noch keine Spielrunden).
 */
import { CONFIG } from './game/config.js';
import { createMapLayout } from './game/map.js';
import {
  createDemoState, setResting, toggleResting, adjustTroops, sleepTestActive,
} from './game/demoState.js';
import { createScene } from './render/scene.js';
import { createCameraRig } from './render/camera.js';
import { createTapPicker } from './ui/tapPicker.js';
import { createTileInfo } from './ui/tileInfo.js';
import { createDevPanel } from './ui/devPanel.js';

const HINT_VISIBLE_MS = 7000;

function start() {
  const canvas = document.getElementById('game-canvas');
  const hud = document.getElementById('hud');
  const layout = createMapLayout(CONFIG);

  let view;
  try {
    view = createScene(canvas, layout);
  } catch (err) {
    window.showGameError?.('3D-Grafik (WebGL) konnte nicht gestartet werden: ' + err.message);
    return;
  }
  const { renderer, scene, board, markers, selection, update: updateScene } = view;
  const rig = createCameraRig(canvas, board.size);

  // --- Zustand (reines JSON) & Auswahl -----------------------------------------
  let state = createDemoState(CONFIG);
  let selectedId = null;
  let seed = CONFIG.defaultSeed;

  const tileInfo = createTileInfo(hud, CONFIG, () => select(null));
  const devPanel = createDevPanel(hud, {
    onToggleSleepDemo() {
      setState(setResting(state, state.sleepTestTiles, !sleepTestActive(state)));
    },
    onToggleSleepSelected() {
      if (selectedId !== null) setState(toggleResting(state, selectedId));
    },
    onTroops(delta) {
      if (selectedId !== null) setState(adjustTroops(state, selectedId, delta));
    },
    onReroll() {
      seed += 1;
      const fresh = createDemoState(CONFIG, seed);
      // Schlaf-Testfelder wie bisher beibehalten
      setState(setResting(fresh, fresh.sleepTestTiles, sleepTestActive(state)));
    },
  });

  /** Neuen Zustand übernehmen und alles Sichtbare aktualisieren. */
  function setState(next) {
    state = next;
    markers.sync(state);
    refreshUi();
  }

  function select(id) {
    selectedId = id;
    board.setHighlight(id);
    selection.select(id);
    refreshUi();
  }

  function refreshUi() {
    const tile = selectedId === null ? null : state.tiles[selectedId];
    tileInfo.show(tile);
    devPanel.refresh({ sleepDemoOn: sleepTestActive(state), selectedTile: tile });
  }

  // Antippen: gleiches Feld nochmal → Auswahl aufheben; daneben → aufheben
  createTapPicker(canvas, () => rig.camera, board.group, layout.gridSize, (id) => {
    select(id === selectedId ? null : id);
  });

  markers.sync(state);
  refreshUi();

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

  // Für Tests/Fehlersuche (z. B. im Browser-Test): aktueller Zustand
  window.__game = { getState: () => state, select, getSelected: () => selectedId };
  window.__gameStarted = true; // Signal an den Fehler-Banner-Wächter
}

start();
