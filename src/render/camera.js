/*
 * Touch-optimierte Kamera: freie 360°-Drehung, harte Grenzen für Neigung, Zoom und Verschieben.
 *
 * Gesten:
 *   1 Finger                         → Brett verschieben
 *   2 Finger auseinander/zusammen    → zoomen
 *   2 Finger drehen (wie ein Regler) → Brett um volle 360° drehen
 *   2 Finger gemeinsam seitlich       → ebenfalls drehen (MapControls)
 *   2 Finger gemeinsam hoch/runter    → auf der Karte nach vorne/hinten fahren
 *   Maus: links = verschieben, rechts = drehen, Rad = zoomen
 *
 * Grenzen: Die Neigung ist FEST (config.view.camera.fixedPolar, schräge Brettspiel-Sicht),
 * Zoom passend zur Bildschirmform, Blickpunkt bleibt über dem Brett.
 * resetNorth() dreht sanft in die Standard-Ausrichtung zurück (Kompass-Knopf).
 */
import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { CONFIG } from '../game/config.js';

// Alle Kamera-Werte stehen zentral in src/game/config.js (view.camera)
const C = CONFIG.view.camera;
const FOV = C.fov;
const START_POLAR = C.fixedPolar; // Neigung ist fest (schräge Brettspiel-Sicht)
const START_AZIMUTH = C.startAzimuth;
const TARGET_Y = C.targetY;
const START_ZOOM = C.startZoom;
const BOUNDING_RADIUS = C.boundingRadius;
const RESET_SPEED = C.resetSpeed;

/**
 * @param {HTMLCanvasElement} canvas
 * @param {number} boardSize Kantenlänge des Bretts in 3D-Einheiten
 */
export function createCameraRig(canvas, boardSize) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  camera.layers.enable(1); // Ebene 1 = Zahlen-Schilder & Schlafsymbol (Sprites)
  const controls = new MapControls(camera, canvas);

  controls.enableDamping = true;       // weiches Nachgleiten (Verschieben, Drehen)
  controls.dampingFactor = C.damping;
  controls.screenSpacePanning = false; // verschieben parallel zum Brett
  controls.zoomToCursor = true;        // Pinch zoomt dorthin, wo die Finger sind
  controls.rotateSpeed = C.rotateSpeed;
  controls.panSpeed = C.panSpeed;
  controls.zoomSpeed = C.zoomSpeed;
  // Neigung gesperrt: Drehen und Zoomen kippen die Perspektive nie
  controls.minPolarAngle = C.fixedPolar;
  controls.maxPolarAngle = C.fixedPolar;
  controls.minAzimuthAngle = -Infinity;  // volle 360° Drehung
  controls.maxAzimuthAngle = Infinity;
  controls.minDistance = C.minDistance;
  controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };

  const panLimit = boardSize / 2 + C.panMargin; // Blickpunkt bleibt über der Karte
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
    twistVelocity = 0;
    forwardVelocity = 0;
    shownDistance = null;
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

  /** Aktuelle Neigung (Radiant, 0 = von oben) – für Tests. */
  function getPolar() {
    offset.copy(camera.position).sub(controls.target);
    spherical.setFromVector3(offset);
    return spherical.phi;
  }

  /** Blickpunkt und Kamera waagerecht in Blickrichtung verschieben (vor > 0, zurück < 0). */
  const fwd = new THREE.Vector3();
  function moveForward(dist) {
    fwd.copy(controls.target).sub(camera.position);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-8) return;
    fwd.setLength(dist);
    controls.target.add(fwd);
    camera.position.add(fwd);
    clampPan();
  }

  /** Kompass-Knopf: sanft zurück nach Norden drehen (Zoom/Position bleiben). */
  function resetNorth() {
    resetGoal = START_AZIMUTH;
  }

  // --- Twist-Geste: zwei Finger wie einen Drehregler drehen ----------------------------
  // Die Drehung wird nicht sofort angewendet, sondern als „Schwung“ gesammelt und in
  // update() weich abgegeben → kein Ruckeln, sanfter Nachlauf nach dem Loslassen.
  // Beim Aufsetzen/Abheben eines Fingers wird der Bezugswinkel sofort neu gesetzt,
  // damit beim Wechsel 1 ↔ 2 Finger nichts springt.
  const touches = new Map();
  let lastAngle = null;
  let lastMidY = null;          // Mittelpunkt der zwei Finger (für Vor/Zurück)
  let twistVelocity = 0;
  let forwardVelocity = 0;      // gesammelte Vor/Zurück-Bewegung (3D-Einheiten)
  const angleOf = () => {
    const [a, b] = [...touches.values()];
    return Math.atan2(b.y - a.y, b.x - a.x);
  };
  const midYOf = () => {
    const [a, b] = [...touches.values()];
    return (a.y + b.y) / 2;
  };
  const reanchor = () => {
    lastAngle = touches.size === 2 ? angleOf() : null;
    lastMidY = touches.size === 2 ? midYOf() : null;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    reanchor();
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
    if (Math.abs(d) < 0.5) twistVelocity -= d; // große Sprünge (Finger vertauscht) ignorieren
    // Vor/Zurück: beide Finger gemeinsam hoch = nach vorne (in die Karte hinein)
    const midY = midYOf();
    const dy = midY - lastMidY;
    lastMidY = midY;
    if (Math.abs(dy) < 80) forwardVelocity -= dy * C.forwardSpeed;
  });
  const lift = (e) => {
    touches.delete(e.pointerId);
    reanchor();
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
    controls.maxDistance = fitDistance * C.maxZoomOut;
    controls.update();
  }

  // Weicher Zoom: Die Kamera folgt dem gewünschten Abstand mit leichter Verzögerung,
  // statt bei jedem Pinch-Ereignis direkt zu springen.
  let shownDistance = null;
  const dir = new THREE.Vector3();
  function smoothZoom(dt) {
    dir.copy(camera.position).sub(controls.target);
    const wanted = dir.length();
    if (shownDistance === null || Math.abs(wanted - shownDistance) < 1e-4) {
      shownDistance = wanted;
      return;
    }
    const k = 1 - Math.pow(C.zoomSmoothing, dt * 60);
    shownDistance += (wanted - shownDistance) * k;
    camera.position.copy(controls.target).add(dir.setLength(shownDistance));
  }

  /** Pro Frame aufrufen (Damping, Twist-Nachlauf, Zoom-Glättung, Rückdrehung). dt in Sekunden. */
  function update(dt = 1 / 60) {
    if (Math.abs(forwardVelocity) > 1e-5) {
      // weich nach vorne/hinten fahren (Blickrichtung waagerecht), Grenzen über clampPan
      const step = forwardVelocity * Math.max(1 - Math.pow(C.twistInertia, dt * 60), 0.35);
      moveForward(step);
      forwardVelocity -= step;
    }
    if (Math.abs(twistVelocity) > 1e-5) {
      // Hälfte sofort, Rest klingt weich aus (bildratenunabhängig)
      const share = 1 - Math.pow(C.twistInertia, dt * 60);
      const step = twistVelocity * Math.max(share, 0.35);
      rotateBy(step);
      twistVelocity -= step;
    }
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
    smoothZoom(dt);
  }

  return { camera, controls, resize, resetView, resetNorth, getAzimuth, getPolar, update };
}
