/*
 * Einstiegspunkt: verbindet Konfiguration, Spielzustand, 3D-Szene, Kamera und HUD.
 * Meilenstein 4: spielbare Partie gegen 3 KIs. Den Ablauf (Forts, Planung, Ausführung,
 * Spielende) steuert src/ui/matchFlow.js; diese Datei verdrahtet nur alles.
 */
import { labelAngleFor } from './render/mapLabels.js';
import { CONFIG } from './game/config.js';
import { CIVILIZATIONS, getCiv } from './game/civilizations.js';
import { generateMap } from './game/mapgen.js';
import { createInitialState } from './game/state.js';
import { visibleTroopIds } from './game/visibility.js';
import { setResting, adjustTroops } from './game/devTools.js';
import { createScene } from './render/scene.js';
import { CIV_COLORS } from './render/palette.js';
import { createCameraRig } from './render/camera.js';
import { createTapPicker } from './ui/tapPicker.js';
import { createTileInfo } from './ui/tileInfo.js';
import { createDevPanel } from './ui/devPanel.js';
import { createRoundBar } from './ui/roundBar.js';
import { createOrderCard } from './ui/orderCard.js';
import { createEndScreen } from './ui/endScreen.js';
import { createMatchFlow } from './ui/matchFlow.js';

const HINT_VISIBLE_MS = 7000;
const VIEWERS = [...CIVILIZATIONS.map((c) => c.id), null]; // null = alles sehen

/** Je Zivilisation ein Base-Gebiet (keine Hauptstadt, kein Fort) für die Schlaf-Demo (Testhilfe). */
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

  let state = createInitialState(CONFIG); // Platzhalter, flow.newGame() setzt den echten Start
  const gen = generateMap(CONFIG);

  let view;
  try {
    view = createScene(canvas, gen, state.map);
  } catch (err) {
    window.showGameError?.('3D-Grafik (WebGL) konnte nicht gestartet werden: ' + err.message);
    return;
  }
  const {
    renderer, scene, board, painter, markers, decorations, capitalWalls, arrows, fx, update: updateScene,
  } = view;
  const rig = createCameraRig(canvas, board.size);

  let viewer = CONFIG.humanPlayer;
  let selectedId = null;
  let paintedOwners = '';

  const tileInfo = createTileInfo(hud, CONFIG, () => select(null));
  const roundBar = createRoundBar(hud, {
    onReady: () => flow.ready(),
    onReset: () => flow.resetOrders(),
    onFast: () => flow.toggleFast(),
  });
  const orderCard = createOrderCard(hud, {
    onConfirm: (troops) => flow.confirmOrder(troops),
    onCancel: () => flow.cancelOrder(),
  });
  const endScreen = createEndScreen(hud, {
    onWatch: () => flow.watch(),
    onNewGame: () => flow.newGame(),
  });
  const devPanel = createDevPanel(hud, {
    onCycleViewer() {
      viewer = VIEWERS[(VIEWERS.indexOf(viewer) + 1) % VIEWERS.length];
      if (viewer) applyPerspective(viewer); // Testhilfe: Perspektive der gewählten Zivilisation
      setState(state);
    },
    onTestRound: () => flow.finishNow(),   // Planung sofort beenden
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
    onNewGame: () => flow.newGame(),
  });

  const flow = createMatchFlow({
    config: CONFIG,
    colors: CIV_COLORS,
    getState: () => state,
    setState: (next) => setState(next),
    getViewer: () => viewer,
    setViewer(id) {
      viewer = id;
      if (id) applyPerspective(id);
      setState(state);
    },
    select: (id) => select(id),
    getSelected: () => selectedId,
    arrows,
    fx,
    walls: capitalWalls,
    roundBar,
    orderCard,
    endScreen,
    onRefresh: () => refreshUi(),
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
      lastRound: `Phase: ${flow.mode}`,
    });
    const me = getCiv(CONFIG.humanPlayer).shortName;
    status.textContent = `Runde ${state.round} · Du: ${me}${viewer !== CONFIG.humanPlayer ? ` · Ansicht: ${viewerName}` : ''}`;
    if (orderCard.isOpen) tileInfo.show(null, null, false); // Befehlskarte hat Vorrang
  }

  // Antippen → Ablauf (Fort setzen, Start/Ziel eines Befehls, sonst Info)
  createTapPicker(canvas, () => rig.camera, board.group, painter.idAt, (id) => flow.tap(id));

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
  flow.newGame();           // Partie starten: KIs setzen Forts, du setzt deine 2 Forts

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
    flow.tick(t);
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
    flow, tap: (id) => flow.tap(id), fx,
  };
  window.__gameStarted = true; // Signal an den Fehler-Banner-Wächter
}

start();
