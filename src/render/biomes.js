/*
 * Landschaft je Gebiet (rein optisch): Start-Bases zeigen die Landschaft ihrer
 * Zivilisation, neutrale Gebiete sind schlicht und nehmen zur nächsten Ecke hin
 * deren Stil an.
 */
import * as THREE from 'three';
import { CIVILIZATIONS } from '../game/civilizations.js';
import { mulberry32 } from '../game/rng.js';
import { BIOME_COLORS } from './palette.js';

const CORNER_UV = { nw: [-1, -1], ne: [1, -1], sw: [-1, 1], se: [1, 1] };

/**
 * @param {{anchor:{u,v}, homeOf:string|null}} t Gebiet aus state.map.territories
 * @returns {{ civ: string, blend: number }} civ = Landschafts-Zivilisation, blend 0..1
 *   (Start-Base: blend 1; neutral: je näher an der Ecke, desto mehr)
 */
export function biomeOf(t) {
  if (t.homeOf) return { civ: t.homeOf, blend: 1 };
  let best = null;
  let bestD = Infinity;
  for (const c of CIVILIZATIONS) {
    const [cu, cv] = CORNER_UV[c.corner];
    const d = Math.hypot(t.anchor.u - cu, t.anchor.v - cv);
    if (d < bestD) { bestD = d; best = c.id; }
  }
  return { civ: best, blend: Math.max(0, Math.min(1, 1 - (bestD - 0.7) / 0.9)) };
}

/** Grundfarbe des Bodens (vor der Besitzfarbe). */
export function terrainColor(t) {
  const rng = mulberry32(5000 + t.id);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const { civ, blend } = biomeOf(t);
  const color = new THREE.Color(pick(BIOME_COLORS.neutral));
  color.lerp(new THREE.Color(pick(BIOME_COLORS[civ])), t.homeOf ? 1 : blend * 0.5);
  color.offsetHSL(0, 0, (rng() - 0.5) * 0.04);
  return color;
}
