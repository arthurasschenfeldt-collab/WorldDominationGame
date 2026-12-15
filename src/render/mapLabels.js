/*
 * Gebietsnamen auf der Karte: Position, Schriftgröße und freizuhaltende Fläche.
 *
 * Eine gemeinsame Quelle für
 *   - mapPainter.js (zeichnet die Namen),
 *   - terrain.js (keine Berge unter Namen),
 *   - decorations.js / cities.js (keine Modelle auf Namen),
 * damit Namen nie verdeckt werden.
 * Alle Angaben in normierten Kartenkoordinaten (u, v ∈ [−1, 1]).
 */

/** Bezugsauflösung der Karten-Textur (Schriftgrößen sind in diesen Pixeln angegeben). */
export const LABEL_TEX_RES = 1024;
const PX = 2 / LABEL_TEX_RES; // ein Textur-Pixel in normierten Koordinaten

/**
 * @param {{territories:Array}} mapData state.map
 * @returns {Array<{id, text, u, v, size, capital, halfW, halfH}>}
 */
export function mapLabels(mapData) {
  return mapData.territories.map((t) => {
    const capital = !!t.capitalOf;
    const size = capital ? 21 : Math.max(13, Math.min(17, Math.round(t.area * 520)));
    const text = capital ? t.name.toUpperCase() : t.name;
    // geschätzte Textbreite (Serifenschrift; fett/Großbuchstaben breiter)
    const charW = size * (capital ? 0.7 : 0.52);
    return {
      id: t.id,
      text,
      u: t.anchor.u,
      v: t.anchor.v + (capital ? 62 : 40) * PX, // unterhalb des Ankers (Helm/Fort)
      size,
      capital,
      // Hauptstädte: Platz für die Krone links neben dem Namen einplanen
      halfW: (text.length * charW) / 2 * PX + 6 * PX + (capital ? size * 1.3 * PX : 0),
      halfH: size / 2 * PX + 4 * PX,
    };
  });
}

/** Liegt (u, v) auf einer Namensfläche (plus Sicherheitsrand)? */
export function onLabel(labels, u, v, margin = 0.012) {
  for (const l of labels) {
    if (Math.abs(u - l.u) <= l.halfW + margin && Math.abs(v - l.v) <= l.halfH + margin) return true;
  }
  return false;
}
