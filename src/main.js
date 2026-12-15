/*
 * Einstiegspunkt: verbindet Konfiguration, Spielzustand, 3D-Szene, Kamera und HUD.
 * Meilenstein 3: organische Gebietskarte, Besitzfarben, Nebel („?“), Forts mit
 * Schützen, reine Spiellogik (siehe tests.html). Noch keine echte Partie (M4).
 */
import { labelAngleFor } from './render/mapLabels.js';
import { CONFIG } from './game/config.js';
import { CIVILIZATIONS, getCiv } from './game/civilizations.js';
import { generateMap } from './game/mapgen.js';
import { createInitialState, autoPlaceAllForts } from './game/state.js';
import { resolveRound } from './game/rules.js';
import { visibleTroopIds } from './game/visibility.js';
import { setResting, adjustTroops, randomOrders } from './game/devTools.js';
import { createScene } from './render/scene.js';
import { CIV_COLORS } from './render/palette.js';
import { createCameraRig } from './render/camera.js';
import { createTapPicker } from './ui/tapPicker.js';
import { createTileInfo } from './ui/tileInfo.js';
import { createDevPanel } from './ui/devPanel.js';

const HINT_VISIBLE_MS = 7000;
const VIEWERS = [...CIVILIZATIONS.map((c) => c.id), null]; // null = alles sehen

/** Neues Spiel: Startzustand, Forts automatisch gesetzt, Schlaf-Demo aktiv. */
function newGame() {
  const state = autoPlaceAllForts(createInitialState(CONFIG), CONFIG);
  return setResting(state, sleepDemoIds(state), true);
}

/** Je Zivilisation ein Base-Gebiet (keine Hauptstadt, kein Fort) für die Schlaf-Demo. */
function sleepDemoIds(state) {
  return CIVILIZATIONS.map((c) => state.territories.find((t) => t.owner === c.id
    && !t.fort && t.troops > 0 && !state.map.territories[t.id].capitalOf)?.id).filter((id) => id !== undefined);
}

/** Himmelsverlauf aus config.js (view.sky) setzen. */
function applySky() {
  const s = CONFIG.view.sky;
  document.body.style.background = `linear-gradient(180deg, ${s.top} 0%, ${s.middle} 45%, ${s.horizon} 100%)`;
}

function start() {
  applySky();
  const canvas = document.getElementById('game-canvas');
  const hud = document.getElementById('hud');
  const status = document.getElementById('hud-status');

  let state = newGame();
  const gen = generateMap(CONFIG);

  let view;
  try {
    view = createScene(canvas, gen, state.map);
  } catch (err) {
    window.showGameError?.('3D-Grafik (WebGL) konnte nicht gestartet werden: ' + err.message);
    return;
  }
  const { renderer, scene, board, painter, markers, decorations, capitalWalls, update: updateScene } = view;
  const rig = createCameraRig(canvas, board.size);

  let viewer = 'rome';
  let selectedId = null;
  let lastRoundText = '';
  let paintedOwners = '';

  const tileInfo = createTileInfo(hud, CONFIG, () => select(null));
  const devPanel = createDevPanel(hud, {
    onCycleViewer() {
      viewer = VIEWERS[(VIEWERS.indexOf(viewer) + 1) % VIEWERS.length];
      if (viewer) applyPerspective(viewer); // Testhilfe: Perspektive der gewählten Zivilisation
      setState(state);
    },
    onTestRound() {
      if (state.phase !== 'planning') { setState(newGame()); return; }
      const seed = CONFIG.defaultSeed + state.round * 7919;
      const orders = randomOrders(state, seed, CONFIG);
      const { state: next, events } = resolveRound(state, orders, seed + 1, CONFIG);
      const count = (type) => events.filter((e) => e.type === type).length;
      lastRoundText = `Runde ${state.round}: ${orders.length} Züge, ${count('battle')} Kämpfe, `
        + `${count('conquer')} Eroberungen`
        + (count('retreat') ? `, ${count('retreat')} Rückzüge` : '');
      const out = events.filter((e) => e.type === 'eliminated').map((e) => getCiv(e.player).name);
      if (out.length) lastRoundText += ` · ausgeschieden: ${out.join(', ')}`;
      // Angriffe auf gehaltene Hauptstädte: Mauer erbebt
      events.filter((e) => e.type === 'battle' && e.walls > 0).forEach((e) => capitalWalls.onAttack(e.to));
      if (next.winner) lastRoundText += ` · 🏆 ${getCiv(next.winner).name} gewinnt!`;
      setState(next);
    },
    onToggleSleepDemo() {
      const ids = sleepDemoIds(state);
      const on = ids.some((id) => state.territories[id].resting > 0);
      setState(setResting(state, ids, !on));
    },
    onToggleSleepSelected() {
      if (selectedId === null) return;
      setState(setResting(state, [selectedId], !(state.territories[selectedId].resting > 0)));
    },
    onTroops(delta) {
      if (selectedId !== null) setState(adjustTroops(state, selectedId, delta));
    },
    onNewGame() {
      lastRoundText = '';
      setState(newGame());
    },
  });

  /** Neuen Zustand übernehmen und alles Sichtbare aktualisieren. */
  function setState(next) {
    state = next;
    const owners = state.territories.map((t) => t.owner);
    const key = owners.join(',');
    if (key !== paintedOwners) {      // Karte nur bei Besitzwechsel neu malen
      painter.paint(owners);
      decorations.recolor(owners, CIV_COLORS); // Häuser & Mauern in Besitzfarbe
      paintedOwners = key;
    }
    markers.sync(state, visibleTroopIds(state, viewer));
    capitalWalls.sync(state);
    refreshUi();
  }

  function select(id) {
    selectedId = id;
    painter.setSelected(id);
    refreshUi();
  }

  function refreshUi() {
    const visible = visibleTroopIds(state, viewer);
    tileInfo.show(selectedId === null ? null : state, selectedId, selectedId !== null && visible.has(selectedId));
    const viewerName = viewer ? getCiv(viewer).shortName : 'Alles (Zuschauer)';
    const sleepOn = sleepDemoIds(state).some((id) => state.territories[id].resting > 0);
    devPanel.refresh({
      viewerName,
      sleepDemoOn: sleepOn,
      selected: selectedId === null ? null : state.territories[selectedId],
      lastRound: lastRoundText,
    });
    status.textContent = `Meilenstein 3 · Runde ${state.round} · Ansicht: ${viewerName}`;
  }

  // Antippen: gleiches Gebiet nochmal → Auswahl aufheben; daneben → aufheben
  createTapPicker(canvas, () => rig.camera, board.group, painter.idAt, (id) => {
    select(id === selectedId ? null : id);
  });

  setState(state);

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
  /** Feste Perspektive einer Zivilisation: Kamera + lesbar gedrehte Namen. */
  function applyPerspective(civ) {
    rig.setCivilization(civ);
    const angle = labelAngleFor(rig.getAzimuth());
    painter.setLabelAngle(angle);
    view.surroundings.setTextAngle(angle);
  }
  applyPerspective(viewer); // feste Perspektive der gespielten Zivilisation (eigene Hauptstadt vorne)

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
  let lastT = 0;
  renderer.setAnimationLoop(() => {
    const t = (performance.now() - startTime) / 1000;
    const dt = Math.min(0.1, t - lastT);
    lastT = t;
    updateScene(t);
    rig.update(dt);
    renderer.render(scene, rig.camera);
  });

  // Für Browser-Tests/Fehlersuche
  window.__game = {
    getState: () => state, select, getSelected: () => selectedId,
    getViewer: () => viewer, idAt: painter.idAt, getAzimuth: () => rig.getAzimuth(),
    getCamera: () => rig.camera.position.toArray().map((n) => Math.round(n * 1000) / 1000),
    getPolar: () => rig.getPolar(), getDistance: () => rig.getDistance(), getLimits: () => rig.getLimits(),
    setState, wallAttack: (id) => capitalWalls.onAttack(id),
  };
  window.__gameStarted = true; // Signal an den Fehler-Banner-Wächter
}

start();
