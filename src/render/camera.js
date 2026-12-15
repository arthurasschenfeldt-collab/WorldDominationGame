/*
 * Kamera mit FESTER Perspektive je Zivilisation – kein Drehen, kein Kippen.
 *
 * Eigene, schlanke Steuerung (keine OrbitControls/MapControls mehr, damit keine
 * versteckte Dreh-/Kipp-Logik existiert):
 *   1 Finger / linke Maustaste  → Karte verschieben. Der Kartenpunkt unter dem Finger
 *                                 bleibt exakt unter dem Finger (kein Driften).
 *                                 Nach dem Loslassen gleitet die Karte sanft aus.
 *   2 Finger                    → zoomen (Verhältnis der Fingerabstände, hypot) und
 *                                 gleichzeitig verschieben (Mittelpunkt bleibt unter den Fingern)
 *   Mausrad                     → zoomen (Desktop)
 *
 * Fehlerquellen, die hier bewusst ausgeschlossen sind:
 *   - Neigung (fixedPolar) und Blickrichtung (civAzimuthDeg) sind Konstanten → nichts kann drehen/kippen.
 *   - Beim Aufsetzen/Abheben eines Fingers wird der Gesten-Anker (Griffpunkt, Pinch-Abstand)
 *     sofort neu gesetzt → kein Springen beim Wechsel 1 ↔ 2 Finger.
 *   - Zoom hart begrenzt: minCameraDistance … min(maxCameraDistance, maxZoomOut × „Brett passt“).
 *   - Verschieben hart begrenzt: Blickpunkt bleibt über der Karte (+ panMargin).
 * Alle Werte: config.js → view.camera.
 */
import * as THREE from 'three';
import { CONFIG } from '../game/config.js';
import { TILE_TOP } from './layout3d.js';
import { zoomLimits, clampZoom } from './cameraLimits.js';

const C = CONFIG.view.camera;
const DEG = Math.PI / 180;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {number} boardSize Kantenlänge der Karte in 3D-Einheiten
 */
export function createCameraRig(canvas, boardSize) {
  const camera = new THREE.PerspectiveCamera(C.fov, 1, 0.1, 120);
  camera.layers.enable(1); // Ebene 1 = Plaketten & Schlafsymbol (Sprites)

  const panLimit = boardSize / 2 + C.panMargin;
  let azimuth = C.civAzimuthDeg.rome * DEG; // wird mit setCivilization() gesetzt
  let fitDistance = 14;
  let maxDistance = C.maxCameraDistance;

  // Kamerazustand: Blickpunkt (x/z) und Abstand. Gezeigt wird ein geglätteter Abstand.
  const target = new THREE.Vector3(0, C.targetY, 0);
  let distance = 14;
  let shownDistance = 14;
  const velocity = new THREE.Vector2(); // Nachgleiten nach dem Loslassen (Einheiten/Bild)

  const offsetDir = new THREE.Vector3();
  function applyCamera() {
    offsetDir.setFromSphericalCoords(1, C.fixedPolar, azimuth);
    camera.position.copy(target).addScaledVector(offsetDir, shownDistance);
    camera.lookAt(target);
    camera.updateMatrixWorld();
  }

  function clampAll() {
    target.x = THREE.MathUtils.clamp(target.x, -panLimit, panLimit);
    target.z = THREE.MathUtils.clamp(target.z, -panLimit, panLimit);
    distance = clampZoom(distance, { min: C.minCameraDistance, max: maxDistance });
  }

  function computeFitDistance(aspect) {
    const vFov = THREE.MathUtils.degToRad(C.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    return C.boundingRadius / Math.sin(Math.min(vFov, hFov) / 2);
  }

  /** Startansicht der aktuellen Zivilisation (Mitte, Start-Zoom). */
  function resetView() {
    // leicht zur eigenen Seite verschoben, damit die eigene Hauptstadt nicht am Rand klebt
    target.set(Math.sin(azimuth) * C.startShiftToOwn, C.targetY, Math.cos(azimuth) * C.startShiftToOwn);
    distance = Math.min(fitDistance * C.startZoom, maxDistance);
    shownDistance = distance;
    velocity.set(0, 0);
    clampAll();
    applyCamera();
  }

  /** Feste Perspektive der gespielten Zivilisation setzen (eigene Hauptstadt vorne). */
  function setCivilization(civId) {
    const deg = C.civAzimuthDeg[civId];
    if (deg === undefined) return;
    azimuth = deg * DEG;
    resetView();
  }

  // --- Bildschirmpunkt → Punkt auf der Kartenebene -----------------------------------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TILE_TOP);
  const hit = new THREE.Vector3();
  function groundAt(clientX, clientY, out) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.ray.intersectPlane(ground, out) ? out : null;
  }

  // --- Gesten ------------------------------------------------------------------------
  const pointers = new Map(); // pointerId → { x, y }
  let grab = null;            // Kartenpunkt, der unter Finger/Mittelpunkt „festgehalten“ wird
  let pinchStart = 0;         // Fingerabstand beim Anker
  let distanceAtPinch = 0;    // Kameraabstand beim Anker
  let lastMove = 0;

  const midpoint = () => {
    const pts = [...pointers.values()];
    const x = pts.reduce((a, p) => a + p.x, 0) / pts.length;
    const y = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    return { x, y };
  };
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(b.x - a.x, b.y - a.y);
  };

  /** Anker neu setzen – bei JEDER Änderung der Fingeranzahl. */
  function reanchor() {
    velocity.set(0, 0);
    shownDistance = distance; // Zoom-Glättung nicht über den Wechsel hinweg mitschleppen
    applyCamera();
    if (pointers.size === 0) { grab = null; return; }
    const m = midpoint();
    grab = groundAt(m.x, m.y, new THREE.Vector3());
    if (pointers.size >= 2) {
      pinchStart = spread();
      distanceAtPinch = distance;
    }
  }

  const g = new THREE.Vector3();
  function onMove() {
    if (!grab || pointers.size === 0) return;
    // 1) Zoom (nur mit 2 Fingern)
    if (pointers.size >= 2 && pinchStart > 10) {
      distance = distanceAtPinch * (pinchStart / Math.max(10, spread()));
      clampAll();
      shownDistance = distance; // während des Pinch direkt folgen → Mittelpunkt bleibt exakt
      applyCamera();
    }
    // 2) Verschieben: Griffpunkt wieder unter Finger/Mittelpunkt bringen
    const m = midpoint();
    if (!groundAt(m.x, m.y, g)) return;
    const dx = grab.x - g.x;
    const dz = grab.z - g.z;
    target.x += dx;
    target.z += dz;
    clampAll();
    applyCamera();
    velocity.set(dx, dz);
    lastMove = performance.now();
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
    reanchor();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    onMove();
  });
  const lift = (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    const keep = velocity.clone();
    const recent = performance.now() - lastMove < 80;
    reanchor();
    // Nachgleiten nur nach einem echten 1-Finger-Wisch
    if (pointers.size === 0 && recent) velocity.copy(keep);
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    distance *= 1 + e.deltaY * C.wheelZoomStep;
    clampAll();
  }, { passive: false });

  /** Bei Größen-/Ausrichtungswechsel aufrufen. */
  function resize(width, height) {
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    fitDistance = computeFitDistance(camera.aspect);
    maxDistance = zoomLimits(fitDistance, C, camera.aspect).max;
    clampAll();
    applyCamera();
  }

  /** Pro Bild: Nachgleiten und Zoom-Glättung (dt in Sekunden). */
  function update(dt = 1 / 60) {
    if (pointers.size === 0 && velocity.lengthSq() > 1e-8) {
      target.x += velocity.x;
      target.z += velocity.y;
      velocity.multiplyScalar(Math.pow(C.panInertia, dt * 60));
      clampAll();
    }
    if (Math.abs(distance - shownDistance) > 1e-4) {
      shownDistance += (distance - shownDistance) * (1 - Math.pow(C.zoomSmoothing, dt * 60));
    } else {
      shownDistance = distance;
    }
    applyCamera();
  }

  // Nur für Tests: feste Winkel nachprüfen
  const sph = new THREE.Spherical();
  const getPolar = () => sph.setFromVector3(camera.position.clone().sub(target)).phi;
  const getAzimuth = () => sph.setFromVector3(camera.position.clone().sub(target)).theta;
  const getDistance = () => camera.position.distanceTo(target);
  const getLimits = () => ({ min: C.minCameraDistance, max: maxDistance });

  return {
    camera, resize, resetView, setCivilization, update,
    getPolar, getAzimuth, getDistance, getLimits,
  };
}
