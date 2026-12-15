/*
 * Die 4 Zivilisationen (reine Daten, keine Grafik).
 * Farben/Modelle stehen getrennt in src/render/palette.js.
 *
 * Ecken: nw = oben links (x 0, y 0), ne = oben rechts, sw = unten links, se = unten rechts.
 * Die Ecken sind fest – jede Zivilisation startet immer in ihrer Ecke.
 */

export const CIVILIZATIONS = Object.freeze([
  Object.freeze({
    id: 'rome',
    name: 'Römisches Imperium',
    shortName: 'Rom',
    corner: 'nw',
    helmet: 'Römischer Helm',
    hype: 'Marschiere über gepflasterte Straßen, sichere deine Grenzen und baue aus deiner Festung ein unaufhaltsames Reich.',
  }),
  Object.freeze({
    id: 'egypt',
    name: 'Ägypten',
    shortName: 'Ägypten',
    corner: 'ne',
    helmet: 'Pharaonenhelm',
    hype: 'Zwischen goldenen Dünen, Palmen und Hafenwasser wartet dein Reich auf den richtigen Moment zum Sturm.',
  }),
  Object.freeze({
    id: 'greece',
    name: 'Griechenland',
    shortName: 'Griechenland',
    corner: 'sw',
    helmet: 'Griechischer Helm',
    hype: 'Weiße Säulen, blaue Akzente und kluge Züge – überliste deine Gegner, bevor sie reagieren können.',
  }),
  Object.freeze({
    id: 'babylon',
    name: 'Babylon',
    shortName: 'Babylon',
    corner: 'se',
    helmet: 'Babylonischer Helm',
    hype: 'Von hohen Türmen blickst du auf das Schlachtfeld und schlägst genau dort zu, wo niemand damit rechnet.',
  }),
]);

/** Zivilisation per id (oder undefined für neutral). */
export function getCiv(id) {
  return CIVILIZATIONS.find((c) => c.id === id);
}
