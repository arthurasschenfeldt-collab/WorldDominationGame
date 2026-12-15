/*
 * Tests: Bedien-Logik ohne 3D – Timer-Anzeige, Zoom-Grenzen, Truppen-Regler (Drag & Drop, ×).
 */
import { group, test, assert, assertEqual } from './harness.js';
import { CONFIG } from './helpers.js';
import { formatClock } from '../src/ui/roundBar.js';
import { zoomLimits, clampZoom } from '../src/render/cameraLimits.js';
import { createTroopPicker } from '../src/ui/troopPicker.js';

group('Bedienung');

test('Timer-Anzeige: 1:30 zu Rundenbeginn, sauber formatiert', () => {
  assertEqual(formatClock(CONFIG.roundDurationSec * 1000), '1:30');
  assertEqual(formatClock(65000), '1:05');
  assertEqual(formatClock(9001), '0:10');
  assertEqual(formatClock(0), '0:00');
  assertEqual(formatClock(-500), '0:00');
});

test('Zoom-Grenzen: Rauszoomen hart begrenzt', () => {
  const C = CONFIG.view.camera;
  const lim = zoomLimits(40, C); // sehr schmaler Bildschirm: „passt“ wäre weit weg
  assertEqual(lim.max, C.maxCameraDistance, 'maxCameraDistance greift');
  assert(C.maxCameraDistance <= 13, 'nicht zu weit weg');
  assertEqual(clampZoom(99, lim), lim.max);
  assertEqual(clampZoom(0.1, lim), C.minCameraDistance);
  const wide = zoomLimits(8, C);
  assertEqual(wide.max, 8 * C.maxZoomOut, 'breiter Bildschirm: Brett passt gerade');
  const portrait = zoomLimits(40, C, 0.6);
  assertEqual(portrait.max, C.maxCameraDistancePortrait, 'Hochformat: eigene harte Grenze');
  assert(C.maxCameraDistancePortrait <= 20);
});

test('Truppen-Regler: öffnet mit allen Truppen, Regler begrenzt, × bricht ab', () => {
  const root = document.createElement('div');
  let cancelled = 0;
  const p = createTroopPicker(root, { onHover: () => '', onDrop: () => ({ ok: true }), onCancel: () => { cancelled++; } });
  p.open({ name: 'Latium', available: 7, homeScreen: () => ({ x: 10, y: 10 }) });
  assertEqual(p.stage, 'slider');
  assertEqual(p.troops, 7);
  p.setTroops(99);
  assertEqual(p.troops, 7, 'nie mehr als verfügbar');
  p.setTroops(0);
  assertEqual(p.troops, 1, 'mindestens 1');
  p.cancel();
  assertEqual(p.stage, 'closed');
  assertEqual(cancelled, 1);
  assert(root.querySelector('#troop-picker').hidden, 'Regler ausgeblendet');
}, { browserOnly: true });

test('Truppen-Regler: „Weiter“ → Drag & Drop, Ablegen setzt den Befehl, × auch im Ziehen', () => {
  const root = document.createElement('div');
  const drops = [];
  let ok = false;
  let cancelled = 0;
  const p = createTroopPicker(root, {
    onHover: () => '',
    onDrop: (x, y, n) => { drops.push(n); return ok ? { ok: true } : { ok: false, reason: 'kein Ziel' }; },
    onCancel: () => { cancelled++; },
  });
  p.open({ name: 'Latium', available: 5, homeScreen: () => ({ x: 0, y: 0 }) });
  p.setTroops(3);
  p.startDrag();
  assertEqual(p.stage, 'drag');
  assert(!root.querySelector('#drag-layer').hidden, 'Zieh-Ebene aktiv');
  assert(!p.dropAt(5, 5).ok, 'ungültiges Ziel');
  assertEqual(p.stage, 'drag', 'bleibt im Ziehen');
  ok = true;
  assert(p.dropAt(5, 5).ok);
  assertEqual(drops, [3, 3]);
  assertEqual(p.stage, 'closed');
  p.open({ name: 'Latium', available: 5, homeScreen: () => ({ x: 0, y: 0 }) });
  p.startDrag();
  p.cancel();
  assertEqual([p.stage, cancelled], ['closed', 1]);
}, { browserOnly: true });
