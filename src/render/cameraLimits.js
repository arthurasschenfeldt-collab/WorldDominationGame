/*
 * Zoom-Grenzen der Kamera als reine Rechnung (ohne Three.js) – damit tests.html sie prüfen kann.
 *   fitDistance = Abstand, bei dem das ganze Brett gerade ins Bild passt (je Bildschirmform)
 *   max = min(maxCameraDistance (Hochformat: maxCameraDistancePortrait), fitDistance × maxZoomOut), nie kleiner als min
 */
export function zoomLimits(fitDistance, C, aspect = 1.5) {
  const min = C.minCameraDistance;
  // Hochformat (Handy): die Karte steht als Raute quer – etwas mehr Abstand nötig, sonst fehlen die Seitenecken
  const cap = aspect < 1 ? C.maxCameraDistancePortrait : C.maxCameraDistance;
  const max = Math.max(min, Math.min(cap, fitDistance * C.maxZoomOut));
  return { min, max };
}

/** Abstand auf die Grenzen begrenzen. */
export function clampZoom(distance, limits) {
  return Math.min(limits.max, Math.max(limits.min, distance));
}
