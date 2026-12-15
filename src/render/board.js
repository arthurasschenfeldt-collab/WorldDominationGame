/*
 * Das schwebende Spielbrett (nur Grafik, keine Spiellogik) – flach wie ein
 * edles Brettspiel:
 *
 *   1. Gelände mit Hügeln/Bergen (terrain.js), bemalt mit der historischen
 *      Karte (mapPainter.js); das ausgewählte Gebiet leuchtet pulsierend
 *   2. dünne Kartenplatte darunter
 *   3. flacher Rahmen (kaum höher als die Karte) aus dunklem Nussholz mit Goldeinlage, Messing-Eckbeschlägen
 *      und einem Kompass-Medaillon an der Südkante
 *   4. dünne Bodenplatte – darunter schweben nur noch Wolken (clouds.js)
 *
 * Koordinaten: Kartenoberfläche bei y = TILE_TOP, Brettmitte bei x = 0 / z = 0.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BOARD_SIZE, TILE_TOP, HALF } from './layout3d.js';

const FRAME_W = 0.24;      // Breite des Holzrahmens
const FRAME_H = 0.025;     // Rahmen nur minimal über der Karte → verdeckt keine Randgebiete
const BOTTOM = -0.16;      // Unterkante des Bretts

const COLORS = {
  wood: 0x4a2f1f,
  woodLight: 0x6b452c,
  gold: 0xd4a94e,
  brass: 0xb88a3e,
  plate: 0x3b2a20,
  slab: 0xcdb48a,
};

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...extra });
}

/** Dünne Kartenplatte (Oberseite wird vom Gelände verdeckt). */
function createMapSlab() {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(BOARD_SIZE, TILE_TOP - BOTTOM, BOARD_SIZE), mat(COLORS.slab));
  mesh.position.y = (TILE_TOP + BOTTOM) / 2;
  mesh.receiveShadow = true;
  mesh.raycast = () => {}; // angetippt wird das Gelände
  return mesh;
}

/**
 * Gelände: fein unterteilte Fläche, nach dem Höhenprofil angehoben, mit der
 * gemalten Karte als Textur. Die Auswahl leuchtet über emissiveMap.
 */
function createTerrainMesh(painter, terrain) {
  const SEG = 200;
  const geo = new THREE.PlaneGeometry(BOARD_SIZE, BOARD_SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2); // liegt jetzt in x/z, v=1 der Textur = Norden (z = −HALF)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / HALF;
    const v = pos.getZ(i) / HALF;
    pos.setY(i, TILE_TOP + 0.002 + terrain.heightAt(u, v));
  }
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    map: painter.texture,
    emissive: 0xfff0b0,
    emissiveMap: painter.glowTexture,
    emissiveIntensity: 0.5,
    roughness: 0.96,
    metalness: 0,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

/** Holzrahmen mit Goldeinlage, Eckbeschlägen und Kompass-Medaillon. */
function createFrame() {
  const group = new THREE.Group();
  group.name = 'frame';
  const wood = mat(COLORS.wood, { roughness: 0.88 });
  const inlay = mat(COLORS.gold, { roughness: 0.55, metalness: 0.4 });
  const brass = mat(COLORS.brass, { roughness: 0.6, metalness: 0.45 });
  const outer = BOARD_SIZE + FRAME_W * 2;
  const h = FRAME_H - BOTTOM + TILE_TOP;      // von der Unterkante bis knapp über die Karte
  const y = BOTTOM + h / 2;

  // Vier Rahmenleisten (abgerundet)
  for (const [w, d, x, z] of [
    [outer, FRAME_W, 0, -(HALF + FRAME_W / 2)], [outer, FRAME_W, 0, HALF + FRAME_W / 2],
    [FRAME_W, BOARD_SIZE, -(HALF + FRAME_W / 2), 0], [FRAME_W, BOARD_SIZE, HALF + FRAME_W / 2, 0],
  ]) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.04), wood);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  // Goldene Einlage-Linie oben auf dem Rahmen
  const topY = BOTTOM + h + 0.001;
  const mid = HALF + FRAME_W / 2;
  for (const [w, d, x, z] of [[outer - 0.1, 0.025, 0, -mid], [outer - 0.1, 0.025, 0, mid], [0.025, outer - 0.1, -mid, 0], [0.025, outer - 0.1, mid, 0]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.006, d), inlay);
    m.position.set(x, topY, z);
    group.add(m);
  }
  // Messing-Eckbeschläge
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const m = new THREE.Mesh(new RoundedBoxGeometry(FRAME_W + 0.03, h + 0.012, FRAME_W + 0.03, 2, 0.02), brass);
      m.position.set(sx * mid, y + 0.006, sz * mid);
      m.castShadow = true;
      group.add(m);
    }
  }
  // Kompass-Medaillon an der Südkante (Nord zeigt zur Karte hinauf)
  const medal = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 32), brass);
  medal.add(disc);
  const star = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.13 : 0.035;
    if (i === 0) star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starMesh = new THREE.Mesh(new THREE.ShapeGeometry(star), mat(0x3a2414, { roughness: 0.5 }));
  starMesh.rotation.x = -Math.PI / 2;
  starMesh.position.y = 0.011;
  medal.add(starMesh);
  medal.position.set(0, topY + 0.008, mid);
  group.add(medal);

  // Dünne Bodenplatte
  const plate = new THREE.Mesh(new RoundedBoxGeometry(outer - 0.06, 0.05, outer - 0.06, 2, 0.02), mat(COLORS.plate));
  plate.position.y = BOTTOM - 0.02;
  group.add(plate);

  group.traverse((o) => { o.raycast = () => {}; });
  return group;
}

/**
 * Baut das komplette Brett.
 * @param {object} painter Ergebnis von createMapPainter()
 * @param {object} terrain Ergebnis von createTerrain()
 * @returns {{ group, size, update(timeSec) }}
 */
export function createBoard(painter, terrain) {
  const group = new THREE.Group();
  group.name = 'board';

  group.add(createMapSlab());
  const ground = createTerrainMesh(painter, terrain);
  group.add(ground);
  group.add(createFrame());

  /** Sanftes Schweben und pulsierende Auswahl. */
  function update(timeSec) {
    group.position.y = Math.sin(timeSec * 0.8) * 0.06;
    ground.material.emissiveIntensity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(timeSec * 4.5));
  }

  return { group, size: BOARD_SIZE, update };
}
