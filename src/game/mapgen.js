/*
 * Kartengenerator: organisch geformte Gebiete unterschiedlicher Größe.
 *
 * Reine Mathematik – kein Three.js, kein DOM, kein Math.random.
 *
 * Koordinaten (normiert): u = West → Ost, v = Nord → Süd, beide von −1 bis +1.
 *   Rom = Nordwest (u<0, v<0), Ägypten = Nordost, Griechenland = Südwest, Babylon = Südost.
 *
 * Verfahren:
 *   1. Saatpunkte sind für EIN Viertel (Südost) festgelegt und werden an beiden
 *      Achsen gespiegelt → alle 4 Zivilisationen haben exakt gleiche Bedingungen.
 *   2. Jeder Punkt der Karte gehört zum „nächsten“ Saatpunkt (gewichtet → unterschiedliche
 *      Gebietsgrößen). Vorher wird der Punkt leicht verwirbelt (Sinus-Wellen) → die
 *      Grenzen werden organisch statt gerade.
 *   3. Auf einem Raster werden Fläche, Nachbarn und ein guter Mittelpunkt
 *      („Anker“ für Helm/Monument) je Gebiet bestimmt.
 */
import { mulberry32 } from './rng.js';
import { CIVILIZATIONS } from './civilizations.js';
import { BASE_NAMES, NEUTRAL_NAMES } from './names.js';

/*
 * Saatpunkte für das Südost-Viertel (u, v ≥ 0, Ecke bei 1/1).
 *   kind 'q'  → wird in alle 4 Viertel gespiegelt
 *   kind 'au' → liegt auf der Nord-Süd-Achse (u = 0), 2 Gebiete (Nord/Süd)
 *   kind 'av' → liegt auf der West-Ost-Achse (v = 0), 2 Gebiete (West/Ost)
 *   kind 'c'  → Kartenmitte, 1 Gebiet
 *   w = Gewicht (größer → größeres Gebiet)
 *   base = Index im Namensfeld der Start-Base (0 = Hauptstadt), sonst neutral
 */
const SEEDS = [
  { kind: 'q', u: 0.83, v: 0.83, w: 0.03, base: 0 },
  { kind: 'q', u: 0.52, v: 0.87, w: 0.0, base: 1 },
  { kind: 'q', u: 0.87, v: 0.52, w: 0.004, base: 2 },
  { kind: 'q', u: 0.6, v: 0.6, w: -0.004, base: 3 },
  { kind: 'q', u: 0.24, v: 0.88, w: -0.006, base: 4 },
  { kind: 'q', u: 0.88, v: 0.22, w: -0.008, base: 5 },
  { kind: 'q', u: 0.35, v: 0.63, w: -0.008, base: 6 },
  { kind: 'q', u: 0.63, v: 0.33, w: 0.012 },
  { kind: 'q', u: 0.3, v: 0.32, w: 0.006 },
  { kind: 'au', u: 0, v: 0.8, w: 0.004 },
  { kind: 'au', u: 0, v: 0.42, w: 0.0 },
  { kind: 'av', u: 0.8, v: 0, w: 0.004 },
  { kind: 'av', u: 0.42, v: 0, w: 0.0 },
  { kind: 'c', u: 0, v: 0, w: 0.02 },
];

const WARP_AMP = 0.045;  // Stärke der Verwirbelung (organische Grenzen)
const WARP_RAMP = 0.15;  // an den Spiegelachsen läuft die Verwirbelung weich aus

/** Zivilisation eines Viertels (Vorzeichen von u und v). */
function civOfQuadrant(su, sv) {
  const corner = (sv < 0 ? 'n' : 's') + (su < 0 ? 'w' : 'e');
  return CIVILIZATIONS.find((c) => c.corner === corner).id;
}

/**
 * Erzeugt die Karte.
 * @param {{mapSeed:number, mapGridResolution:number}} config
 * @returns {{ resolution:number, ids:Int16Array, territories:Array, locate:(u:number,v:number)=>number }}
 */
export function generateMap(config) {
  const rng = mulberry32(config.mapSeed * 9973 + 17);
  const sizeVar = config.mapSizeVariation ?? 1; // stärkere Größenunterschiede (Gewichte × Faktor)
  const ph = Array.from({ length: 6 }, () => rng() * Math.PI * 2);

  // Verwirbelung, nur im gefalteten Viertel (|u|, |v|) ausgewertet → spiegelsymmetrisch
  const ramp = (t) => Math.min(1, t / WARP_RAMP);
  const warpU = (u, v) => WARP_AMP * ramp(u) * (
    Math.sin(5.1 * u + 3.3 * v + ph[0]) + 0.5 * Math.sin(11.7 * v - 7.2 * u + ph[1])
    + 0.25 * Math.sin(23 * u + 19 * v + ph[2]));
  const warpV = (u, v) => WARP_AMP * ramp(v) * (
    Math.sin(4.7 * v - 3.9 * u + ph[3]) + 0.5 * Math.sin(12.3 * u + 6.1 * v + ph[4])
    + 0.25 * Math.sin(21 * v - 17 * u + ph[5]));

  // --- Gebiete anlegen (feste Reihenfolge → stabile ids) -------------------
  const territories = [];
  const idTable = new Map(); // "seedIndex:su:sv" → id
  const add = (seedIndex, su, sv) => {
    const seed = SEEDS[seedIndex];
    const id = territories.length;
    const homeOf = seed.base !== undefined ? civOfQuadrant(su, sv) : null;
    territories.push({
      id,
      cls: seedIndex,                 // Symmetrie-Klasse (gleiche Klasse = gespiegeltes Gebiet)
      kind: seed.kind,
      side: { u: su, v: sv },
      homeOf,
      capitalOf: seed.base === 0 ? homeOf : null,
      baseIndex: seed.base ?? null,
    });
    idTable.set(`${seedIndex}:${su}:${sv}`, id);
  };
  SEEDS.forEach((s, i) => {
    if (s.kind === 'q') for (const sv of [-1, 1]) for (const su of [-1, 1]) add(i, su, sv);
    else if (s.kind === 'au') for (const sv of [-1, 1]) add(i, 0, sv);
    else if (s.kind === 'av') for (const su of [-1, 1]) add(i, su, 0);
    else add(i, 0, 0);
  });

  /** Welches Gebiet liegt an der normierten Stelle (u, v)? */
  function locate(u, v) {
    const su = u < 0 ? -1 : 1;
    const sv = v < 0 ? -1 : 1;
    const au = Math.abs(u);
    const av = Math.abs(v);
    const fu = au + warpU(au, av); // bleibt ≥ 0 (WARP_AMP klein genug)
    const fv = av + warpV(au, av);
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < SEEDS.length; i++) {
      const s = SEEDS[i];
      const d = (fu - s.u) ** 2 + (fv - s.v) ** 2 - s.w * sizeVar;
      if (d < bestD) { bestD = d; best = i; }
    }
    const k = SEEDS[best].kind;
    const ku = k === 'q' || k === 'av' ? su : 0;
    const kv = k === 'q' || k === 'au' ? sv : 0;
    return idTable.get(`${best}:${ku}:${kv}`);
  }

  // --- Raster-Auswertung -----------------------------------------------------
  const N = config.mapGridResolution;
  const ids = new Int16Array(N * N);
  const cellUV = (i) => (i + 0.5) / N * 2 - 1;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) ids[y * N + x] = locate(cellUV(x), cellUV(y));
  }

  const T = territories.length;
  const area = new Array(T).fill(0);
  const sumU = new Array(T).fill(0);
  const sumV = new Array(T).fill(0);
  const shared = new Map(); // "a,b" → Anzahl gemeinsamer Kanten
  const addEdge = (a, b) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    shared.set(key, (shared.get(key) || 0) + 1);
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const id = ids[y * N + x];
      area[id]++;
      sumU[id] += cellUV(x);
      sumV[id] += cellUV(y);
      if (x + 1 < N && ids[y * N + x + 1] !== id) addEdge(id, ids[y * N + x + 1]);
      if (y + 1 < N && ids[(y + 1) * N + x] !== id) addEdge(id, ids[(y + 1) * N + x]);
    }
  }

  // Nachbarn: mindestens 2 gemeinsame Rasterkanten (keine bloßen Eck-Berührungen)
  const neighbors = Array.from({ length: T }, () => []);
  for (const [key, count] of shared) {
    if (count < 2) continue;
    const [a, b] = key.split(',').map(Number);
    neighbors[a].push(b);
    neighbors[b].push(a);
  }

  // Abstand jeder Zelle zur nächsten Grenze (oder zum Kartenrand), Breitensuche
  const dist = new Int16Array(N * N).fill(-1);
  const queue = new Int32Array(N * N);
  let qh = 0;
  let qt = 0;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const id = ids[i];
      const edge = x === 0 || y === 0 || x === N - 1 || y === N - 1
        || ids[i - 1] !== id || ids[i + 1] !== id || ids[i - N] !== id || ids[i + N] !== id;
      if (edge) { dist[i] = 0; queue[qt++] = i; }
    }
  }
  while (qh < qt) {
    const i = queue[qh++];
    const x = i % N;
    const y = (i - x) / N;
    for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, y > 0 ? i - N : -1, y < N - 1 ? i + N : -1]) {
      if (j >= 0 && dist[j] < 0) { dist[j] = dist[i] + 1; queue[qt++] = j; }
    }
  }

  // Anker: Zelle mit größtem Grenzabstand (bei Gleichstand nahe am Schwerpunkt,
  // dann nach gefalteten Koordinaten → bleibt spiegelsymmetrisch)
  const anchorBest = territories.map(() => null);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const id = ids[i];
      const u = cellUV(x);
      const v = cellUV(y);
      const cu = sumU[id] / area[id];
      const cv = sumV[id] / area[id];
      const cand = { d: dist[i], c: (u - cu) ** 2 + (v - cv) ** 2, fu: Math.abs(u), fv: Math.abs(v), u, v };
      const b = anchorBest[id];
      if (!b || cand.d > b.d || (cand.d === b.d && (cand.c < b.c - 1e-12
        || (Math.abs(cand.c - b.c) <= 1e-12 && (cand.fu < b.fu || (cand.fu === b.fu && cand.fv < b.fv)))))) {
        anchorBest[id] = cand;
      }
    }
  }

  // Namen
  let neutralIndex = 0;
  for (const t of territories) {
    t.area = area[t.id] / (N * N);                  // Anteil an der ganzen Karte
    t.centroid = { u: sumU[t.id] / area[t.id], v: sumV[t.id] / area[t.id] };
    t.anchor = { u: anchorBest[t.id].u, v: anchorBest[t.id].v };
    t.anchorRoom = anchorBest[t.id].d / N * 2;      // freier Radius um den Anker (normiert)
    t.neighbors = neighbors[t.id].sort((a, b) => a - b);
    t.name = t.homeOf ? BASE_NAMES[t.homeOf][t.baseIndex] : NEUTRAL_NAMES[neutralIndex++ % NEUTRAL_NAMES.length];
  }

  return { resolution: N, ids, distance: dist, territories, locate };
}
