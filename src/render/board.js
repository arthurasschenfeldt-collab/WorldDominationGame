/*
 * Die Spielkarte (nur Grafik, keine Spiellogik).
 *
 * Gelände mit Hügeln/Bergen (terrain.js), bemalt mit der historischen Karte
 * (mapPainter.js). Das ausgewählte Gebiet leuchtet pulsierend.
 * Die Karte endet bündig – kein Rahmen, kein Kasten. Rundherum liegt das
 * „unerkundete Land“ aus surroundings.js auf gleicher Höhe.
 *
 * Koordinaten: Kartenoberfläche bei y = TILE_TOP, Kartenmitte bei x = 0 / z = 0.
 */
import * as THREE from 'three';
import { BOARD_SIZE, TILE_TOP, HALF } from './layout3d.js';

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

/**
 * Baut das komplette Brett.
 * @param {object} painter Ergebnis von createMapPainter()
 * @param {object} terrain Ergebnis von createTerrain()
 * @returns {{ group, size, update(timeSec) }}
 */
export function createBoard(painter, terrain) {
  const group = new THREE.Group();
  group.name = 'board';

  const ground = createTerrainMesh(painter, terrain);
  group.add(ground);

  /** Pulsierende Auswahl. */
  function update(timeSec) {
    ground.material.emissiveIntensity = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(timeSec * 4.5));
  }

  return { group, size: BOARD_SIZE, update };
}
