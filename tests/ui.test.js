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
  assert(C.maxCameraDistance <= 20, 'nicht zu weit weg');
  assertEqual(clampZoom(99, lim), lim.max);
  assertEqual(clampZoom(0.1, lim), C.minCameraDistance);
  const wide = zoomLimits(8, C);
  assertEqual(wide.max, 8 * C.maxZoomOut, 'breiter Bildschirm: Brett passt gerade');
  const portrait = zoomLimits(40, C, 0.6);
  assertEqual(portrait.max, C.maxCameraDistancePortrait, 'Hochformat: eigene harte Grenze');
  assert(C.maxCameraDistancePortrait <= 30);
});

test('Popup „Alle bewegen?“: Ja schickt alle verfügbaren Truppen', () => {
  const root = document.createElement('div');
  const sent = [];
  const p = createTroopPicker(root, { onConfirm: (n) => sent.push(n), onCancel: () => {} });
  p.open({ title: 'Latium → Etrurien', available: 7 });
  assertEqual(p.stage, 'ask');
  assert(root.textContent.includes('Alle 7 Truppe(n) bewegen?'));
  p.confirm();
  assertEqual(sent, [7]);
}, { browserOnly: true });

test('Popup: „Anpassen“ öffnet den Regler, begrenzt auf 1 … verfügbar', () => {
  const root = document.createElement('div');
  const sent = [];
  const p = createTroopPicker(root, { onConfirm: (n) => sent.push(n), onCancel: () => {} });
  p.open({ title: 'A → B', available: 5 });
  p.showAdjust();
  assertEqual(p.stage, 'adjust');
  p.setTroops(99);
  assertEqual(p.troops, 5, 'nie mehr als verfügbar');
  p.setTroops(0);
  assertEqual(p.troops, 1, 'mindestens 1');
  p.setTroops(3);
  p.confirm();
  assertEqual(sent, [3]);
}, { browserOnly: true });

test('Popup: × bricht ab (in beiden Stufen), nichts wird gesendet', () => {
  const root = document.createElement('div');
  const sent = [];
  let cancelled = 0;
  const p = createTroopPicker(root, { onConfirm: (n) => sent.push(n), onCancel: () => { cancelled++; } });
  p.open({ title: 'A → B', available: 4 });
  p.cancel();
  p.open({ title: 'A → B', available: 4 });
  p.showAdjust();
  root.querySelector('.panel__close').click();
  assertEqual([p.stage, cancelled, sent.length], ['closed', 2, 0]);
  assert(root.querySelector('#troop-picker').hidden);
}, { browserOnly: true });
