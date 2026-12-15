import * as THREE from 'three';
import { fbm, smoothstep } from '../Noise.js';
import { createRng } from '../Random.js';
import { MeshBuilder } from './MeshBuilder.js';
import { terrainHeight, pathMask, waterLevel, RIVER, setSampleGrid } from './VillageMap.js';

export const TERRAIN = { size: 320, segments: 220 };
export const COLORS = {
  grassA: 0x78c443, grassB: 0x4f9f36, grassC: 0x9bd04e, grassFar: 0x3f8a3a, dirt: 0xdca865, dirtEdge: 0xb88650,
  rock: 0x8d8d88, rockDark: 0x6b6b68, sand: 0xc9b07a, snow: 0xf1f5f8,
};

/** Terrain mesh: vertex colours carry grass variation, the dirt road, wet sand at the shore, rock on slopes, snow on peaks. */
export function createTerrain(material) {
  const geo = new THREE.PlaneGeometry(TERRAIN.size, TERRAIN.size, TERRAIN.segments, TERRAIN.segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const n1 = TERRAIN.segments + 1, gridH = new Float32Array(n1 * n1), gridP = new Float32Array(n1 * n1), step = TERRAIN.size / TERRAIN.segments;
  const c = new THREE.Color(), a = new THREE.Color(COLORS.grassA), b = new THREE.Color(COLORS.grassB), l = new THREE.Color(COLORS.grassC);
  const far = new THREE.Color(COLORS.grassFar), dirt = new THREE.Color(COLORS.dirt), edge = new THREE.Color(COLORS.dirtEdge);
  const rock = new THREE.Color(COLORS.rock), rockD = new THREE.Color(COLORS.rockDark), sand = new THREE.Color(COLORS.sand), snow = new THREE.Color(COLORS.snow);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), slope = 1 - nrm.getY(i);
    c.copy(b).lerp(a, smoothstep(0.3, 0.7, fbm(x * 0.06, z * 0.06, 3, 9)));
    c.lerp(l, smoothstep(0.62, 0.9, fbm(x * 0.03 + 40, z * 0.03, 3, 4)) * 0.55);
    c.lerp(far, smoothstep(45, 120, Math.hypot(x - 10, z - 6)) * 0.8);
    const pm = pathMask(x, z);
    const gi = Math.round((z + TERRAIN.size / 2) / step) * n1 + Math.round((x + TERRAIN.size / 2) / step); gridH[gi] = y; gridP[gi] = pm;
    c.lerp(edge, Math.min(1, pm * 1.6)).lerp(dirt, smoothstep(0.35, 0.95, pm));
    if (z > RIVER.z0 && z < RIVER.z1) c.lerp(sand, smoothstep(0.9, 0.0, Math.abs(y - waterLevel(z))) * 0.9);
    c.lerp(slope > 0.45 ? rockD : rock, smoothstep(0.16, 0.34, slope));
    c.lerp(snow, smoothstep(46, 62, y + fbm(x * 0.05, z * 0.05, 2, 6) * 8) * smoothstep(0.55, 0.15, slope * 0.8));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  setSampleGrid(TERRAIN.size, TERRAIN.segments, gridH, gridP);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'Terrain'; mesh.receiveShadow = true;
  return mesh;
}

/** Ring of distant jagged peaks (one merged mesh) so the valley is closed by believable mountains, not a flat edge. */
export function createFarMountains(material) {
  const rng = createRng(7731), b = new MeshBuilder(rng, 0.04);
  const low = new THREE.Color(0x4d8a4a), mid = new THREE.Color(0x7d8a86), top = new THREE.Color(0xe8eef2);
  for (let i = 0; i < 46; i++) {
    const ang = (i / 46) * Math.PI * 2 + rng() * 0.12, r = 235 + rng() * 70;
    const h = 70 + rng() * 85, rad = 38 + rng() * 34;
    const x = 10 + Math.cos(ang) * r, z = 6 + Math.sin(ang) * r;
    b.cone(x, h * 0.5 - 12, z, rad, h, 7, (lx, ly, lz, nx, ny, nz, out) => {
      const t = (ly + h / 2) / h;
      out.copy(low).lerp(mid, THREE.MathUtils.smoothstep(t, 0.3, 0.6)).lerp(top, THREE.MathUtils.smoothstep(t, 0.68, 0.82));
    }, [0, rng() * 3, 0]);
  }
  const mesh = new THREE.Mesh(b.toGeometry(), material);
  mesh.name = 'FarMountains'; mesh.frustumCulled = false;
  return mesh;
}
