/*
 * Touch-optimierte Kamera: freie 360°-Drehung, harte Grenzen für Neigung, Zoom und Verschieben.
 *
 * Gesten:
 *   1 Finger                         → Brett verschieben
 *   2 Finger auseinander/zusammen    → zoomen
 *   2 Finger drehen (wie ein Regler) → Brett um volle 360° drehen
 *   2 Finger gemeinsam seitlich/hoch → ebenfalls drehen bzw. neigen (MapControls)
 *   Maus: links = verschieben, rechts = drehen, Rad = zoomen
 *
 * Grenzen: Neigung nur zwischen „fast von oben“ und „schräg“ (nie unter das Brett),
 * Zoom passend zur Bildschirmform, Blickpunkt bleibt über dem Brett.
 * resetNorth() dreht sanft in die Standard-Ausrichtung zurück (Kompass-Knopf).
 */
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';

const FOV = 40;                     // Bildwinkel in Grad
const START_POLAR = 0.95;           // Start-Neigung (0 = senkrecht von oben)
const START_AZIMUTH = 0;            // Standard-Ausrichtung: Norden oben
const MIN_POLAR = 0.15;             // fast von oben
const MAX_POLAR = 1.2;              // flachster Blickwinkel (≈ 69°)
const MIN_DISTANCE = 2.6;           // nächster Zoom
const TARGET_Y = 0;                 // Blickpunkt auf Höhe der Karte
const START_ZOOM = 0.86;            // Start etwas näher als „alles passt sicher“
const BOUNDING_RADIUS = 5.4;        // grob: Radius einer Kugel um das Brett samt Rahmen
const RESET_SPEED = 5;              // Tempo der sanften Rückdrehung

/**
 * @param {HTMLCanvasElement} canvas
 * @param {number} boardSize Kantenlänge des Bretts in 3D-Einheiten
 */
export function createCameraRig(canvas, boardSize) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  camera.layers.enable(1); // Ebene 1 = Zahlen-Schilder & Schlafsymbol (Sprites)
  const controls = new MapControls(camera, canvas);

  controls.enableDamping = true;       // weiches Nachgleiten
  controls.dampingFactor = 0.12;
  controls.screenSpacePanning = false; // verschieben parallel zum Brett
  controls.zoomToCursor = true;        // Pinch zoomt dorthin, wo die Finger sind
  controls.rotateSpeed = 0.6;
  controls.panSpeed = 1.0;
  controls.zoomSpeed = 1.1;
  controls.minPolarAngle = MIN_POLAR;
  controls.maxPolarAngle = MAX_POLAR;
  controls.minAzimuthAngle = -Infinity;  // volle 360° Drehung
  controls.maxAzimuthAngle = Infinity;
  controls.minDistance = MIN_DISTANCE;
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };

  const panLimit = boardSize / 2;
  let fitDistance = 14;
  let resetGoal = null; // Ziel-Azimut der sanften Rückdrehung

  function computeFitDistance(aspect) {
    const vFov = THREE.MathUtils.degToRad(FOV);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    return BOUNDING_RADIUS / Math.sin(Math.min(vFov, hFov) / 2);
  }

  /** Startansicht herstellen (Position, Zoom, Ausrichtung). */
  function resetView() {
    resetGoal = null;
    controls.target.set(0, TARGET_Y, 0);
    const offset = new THREE.Vector3().setFromSphericalCoords(fitDistance * START_ZOOM, START_POLAR, START_AZIMUTH);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
    controls.update();
  }

  // --- Drehen um die Hochachse (für Twist-Geste und Kompass) ------------------------
  const offset = new THREE.Vector3();
  const spherical = new THREE.Spherical();

  /** Aktuelle Blickrichtung (Azimut) in Radiant. */
  function getAzimuth() {
    offset.copy(camera.position).sub(controls.target);
    spherical.setFromVector3(offset);
    return spherical.theta;
  }

  function rotateBy(delta) {
    offset.copy(camera.position).sub(controls.target);
    spherical.setFromVector3(offset);
    spherical.theta += delta;
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
  }

  /** Kompass-Knopf: sanft zurück nach Norden drehen (Zoom/Position bleiben). */
  function resetNorth() {
    resetGoal = START_AZIMUTH;
  }

  // --- Twist-Geste: zwei Finger wie einen Drehregler drehen ----------------------------
  const touches = new Map();
  let lastAngle = null;
  const angleOf = () => {
    const [a, b] = [...touches.values()];
    return Math.atan2(b.y - a.y, b.x - a.x);
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastAngle = touches.size === 2 ? angleOf() : null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size !== 2 || lastAngle === null) return;
    const angle = angleOf();
    let d = angle - lastAngle;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    lastAngle = angle;
    resetGoal = null;
    rotateBy(-d); // Brett folgt der Drehrichtung der Finger
  });
  const lift = (e) => {
    touches.delete(e.pointerId);
    lastAngle = touches.size === 2 ? angleOf() : null;
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  controls.addEventListener('start', () => { resetGoal = null; });

  // --- Blickpunkt auf das Brett begrenzen (Kamera wird mitverschoben) -----------------
  const clamped = new THREE.Vector3();
  function clampPan() {
    const t = controls.target;
    clamped.set(
      THREE.MathUtils.clamp(t.x, -panLimit, panLimit),
      TARGET_Y,
      THREE.MathUtils.clamp(t.z, -panLimit, panLimit),
    );
    if (!clamped.equals(t)) {
      const delta = clamped.clone().sub(t);
      t.add(delta);
      camera.position.add(delta);
    }
  }
  controls.addEventListener('change', clampPan);

  /** Bei Größen-/Ausrichtungswechsel aufrufen. */
  function resize(width, height) {
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    fitDistance = computeFitDistance(camera.aspect);
    controls.maxDistance = fitDistance * 1.3;
    controls.update();
  }

  /** Pro Frame aufrufen (Damping, sanfte Rückdrehung). dt in Sekunden. */
  function update(dt = 1 / 60) {
    if (resetGoal !== null) {
      let d = resetGoal - getAzimuth();
      d = Math.atan2(Math.sin(d), Math.cos(d)); // kürzester Weg
      if (Math.abs(d) < 0.002) {
        rotateBy(d);
        resetGoal = null;
      } else {
        rotateBy(d * Math.min(1, dt * RESET_SPEED));
      }
    }
    controls.update();
  }

  return { camera, controls, resize, resetView, resetNorth, getAzimuth, update };
}
