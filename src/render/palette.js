/*
 * Farben der Zivilisationen und Landschaften (nur Optik).
 */

/** Erkennungsfarbe je Zivilisation (Helm-Sockel, Zahlen-Schild, Rand, Flagge). */
export const CIV_COLORS = Object.freeze({
  rome: 0xb8362c,     // Purpurrot
  egypt: 0xd9a21b,    // Gold
  greece: 0x2f6fc0,   // Ägäisblau
  babylon: 0x2f8f57,  // Gartengrün
  neutral: 0x8a857b,  // Steingrau
});

/** Bodenfarben der Felder je Region (leichte Variation pro Feld). */
export const BIOME_COLORS = Object.freeze({
  rome: [0xc2b39c, 0xb8a890, 0xcbbca4],     // warmes Pflaster
  egypt: [0xe8cf96, 0xdfc387, 0xecd6a3],    // Wüstensand
  greece: [0xeee7d6, 0xe5ddca, 0xdcd3bd],   // heller Kalkstein
  babylon: [0xcfa56c, 0xc59a60, 0xd6ae78],  // Lehm
  neutral: [0x9dba67, 0x93b25e, 0xa7c06f, 0x8fae5a], // Wiese
});

/** Häufig genutzte Materialfarben. */
export const MAT = Object.freeze({
  wood: 0x7a5434,
  woodDark: 0x5c3d26,
  trunk: 0x7b5b3c,
  leaf: 0x5d8a3a,
  leafDark: 0x3f6131,
  olive: 0x8a9a62,
  terracotta: 0xb9573a,
  travertine: 0xe2d2b4,
  marble: 0xf4efe4,
  sandstone: 0xe0c28a,
  mudbrick: 0xc48a50,
  aegeanBlue: 0x2f62b0,
  lapis: 0x2b55a8,
  gold: 0xe0b23c,
  bronze: 0xc28a3c,
  stone: 0xaaa092,
  dark: 0x3a2e28,
  water: 0x3f86a8,
  cloth: 0xf3ead6,
});
