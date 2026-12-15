/*
 * Touch-optimierte Kamera mit harten Grenzen.
 *
 * Gesten (MapControls-Standard):
 *   1 Finger            → Brett verschieben
 *   2 Finger (Pinch)    → zoomen
 *   2 Finger (drehen)   → begrenzt drehen / neigen
 *   Maus: links = verschieben, rechts = drehen, Rad = zoomen
 *
 * Grenzen sorgen dafür, dass man das Brett nie aus dem Blick verliert:
 *   - Zoom zwischen minDistance und maxDistance (passt sich der Bildschirmform an)
 *   - Neigung nur zwischen „fast von oben“ und „schräg“, nie unter das Brett
 *   - Drehung nur in einem begrenzten Bereich um die Startansicht
 *   - Verschieben nur, solange der Blickpunkt über dem Brett bleibt
 */
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';

const FOV = 40;                     // Bildwinkel in Grad
const START_POLAR = 1.0;            // Start-Neigung (0 = senkrecht von oben)
const START_AZIMUTH = 0.35;         // Start-Drehung um die Hochachse
const AZIMUTH_RANGE = 0.9;          // erlaubte Drehung ± um die Startansicht
const MIN_POLAR = 0.2;              // fast von oben
const MAX_POLAR = 1.15;             // flachster Blickwinkel (≈ 66°)
const MIN_DISTANCE = 3.2;           // nächster Zoom
const TARGET_Y = -0.7;              // Blickpunkt leicht unter der Oberfläche → Sockel sichtbar
const START_ZOOM = 0.8;             // Start etwas näher als „alles passt sicher“
const BOUNDING_RADIUS = 5.8;        // grob: Radius einer Kugel um das ganze Brett

/**
 * @param {HTMLCanvasElement} canvas
 * @param {number} boardSize Kantenlänge des Bretts in 3D-Einheiten
 */
export function createCameraRig(canvas, boardSize) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.layers.enable(1); // Ebene 1 = Zahlen-Schilder & Schlafsymbol (Sprites)
  const controls = new MapControls(camera, canvas);

  controls.enableDamping = true;     // weiches Nachgleiten
  controls.dampingFactor = 0.12;
  controls.screenSpacePanning = false; // verschieben parallel zum Brett
  controls.zoomToCursor = true;      // Pinch zoomt dorthin, wo die Finger sind
  controls.rotateSpeed = 0.6;
  controls.panSpeed = 1.0;
  controls.zoomSpeed = 1.1;

  controls.minPolarAngle = MIN_POLAR;
  controls.maxPolarAngle = MAX_POLAR;
  controls.minAzimuthAngle = START_AZIMUTH - AZIMUTH_RANGE;
  controls.maxAzimuthAngle = START_AZIMUTH + AZIMUTH_RANGE;
  controls.minDistance = MIN_DISTANCE;

  // Gesten explizit setzen (falls sich Standardwerte in Three.js ändern)
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };

  const panLimit = boardSize / 2;
  let fitDistance = 14;

  /** Abstand, bei dem das ganze Brett in den Bildschirm passt. */
  function computeFitDistance(aspect) {
    const vFov = THREE.MathUtils.degToRad(FOV);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    const limiting = Math.min(vFov, hFov); // Hochformat: Breite ist knapp
    return BOUNDING_RADIUS / Math.sin(limiting / 2);
  }

  /** Startansicht herstellen. */
  function resetView() {
    controls.target.set(0, TARGET_Y, 0);
    const offset = new THREE.Vector3().setFromSphericalCoords(fitDistance * START_ZOOM, START_POLAR, START_AZIMUTH);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
    controls.update();
  }

  /** Blickpunkt auf das Brett begrenzen (Kamera wird mitverschoben). */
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

  /** Pro Frame aufrufen (nötig wegen Damping). */
  function update() {
    controls.update();
  }

  return { camera, controls, resize, resetView, update };
}
