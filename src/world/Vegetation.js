import * as THREE from 'three';
import { InstanceBatch } from './InstanceBatch.js';
import { mergeGeometries, placed, jitter, gradientByHeight } from './GeometryUtils.js';
import { heightAt, pathMask } from './Terrain.js';
import { isBlocked } from './Layout.js';
import { fbm } from './Noise.js';
import { P } from './Palette.js';

const _c = new THREE.Color();
const tint = (rng, spread = 0.12) => _c.setRGB(1 + (rng() - 0.5) * spread * 2, 1 + (rng() - 0.5) * spread * 2, 1 + (rng() - 0.5) * spread * 2);

function pineGeometries() {
  const trunk = gradientByHeight(placed(new THREE.CylinderGeometry(0.14, 0.26, 1.9, 6), [0, 0.95, 0]), P.bark, P.barkHi, 0, 1.9);
  const cones = [[1.9, 2.5, 2.1], [1.5, 2.3, 3.3], [1.1, 2.1, 4.4], [0.7, 1.7, 5.4]].map(([r, h, y], i) => {
    const c = jitter(new THREE.ConeGeometry(r, h, 7), 0.12, 10 + i);
    const out = placed(c, [0, y, 0]); c.dispose(); return out;
  });
  const foliage = mergeGeometries(cones);
  cones.forEach((c) => c.dispose());
  gradientByHeight(foliage, P.pineLow, P.pineHigh, 1.0, 6.2);
  return { trunk, foliage };
}

function oakGeometries() {
  const trunk = gradientByHeight(placed(new THREE.CylinderGeometry(0.25, 0.38, 2.6, 7), [0, 1.3, 0]), P.bark, P.barkHi, 0, 2.6);
  const crowns = [[2.0, 0, 3.6, 0], [1.4, 1.1, 3.2, 0.4], [1.5, -1.0, 3.4, -0.5], [1.4, 0.2, 4.7, -0.2], [1.3, -0.3, 3.1, 1.1]].map(([r, x, y, z], i) => {
    const s = jitter(new THREE.IcosahedronGeometry(r, 1), 0.22, 30 + i);
    const out = placed(s, [x, y, z]); s.dispose(); return out;
  });
  const foliage = mergeGeometries(crowns);
  crowns.forEach((c) => c.dispose());
  gradientByHeight(foliage, P.oakLow, P.oakHigh, 2.0, 5.8);
  return { trunk, foliage };
}

export function scatterPoints(rng, count, rMin, rMax, accept, tries = count * 40) {
  const pts = [];
  for (let i = 0; i < tries && pts.length < count; i++) {
    const a = rng() * Math.PI * 2, r = rMin + (rMax - rMin) * Math.sqrt(rng());
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (accept(x, z)) pts.push([x, z]);
  }
  return pts;
}

export function createForest(M, rng) {
  const group = new THREE.Group(); group.name = 'Forest';
  const batches = [];
  const species = [
    { geo: pineGeometries(), count: 110, scale: [0.9, 1.9] },
    { geo: oakGeometries(), count: 70, scale: [0.9, 1.6] },
  ];
  for (const sp of species) {
    const trunks = new InstanceBatch(sp.geo.trunk, M.bark, sp.count, { name: 'TreeTrunks' });
    const leaves = new InstanceBatch(sp.geo.foliage, M.foliage, sp.count, { name: 'TreeFoliage' });
    // Groves: accept points where a low-frequency noise is high, plus a few stragglers.
    const pts = scatterPoints(rng, sp.count, 24, 200, (x, z) => !isBlocked(x, z, 3) && (fbm(x * 0.03 + 3, z * 0.03 - 9, 3, 6) > 0.5 || rng() < 0.06));
    for (const [x, z] of pts) {
      const s = sp.scale[0] + rng() * (sp.scale[1] - sp.scale[0]);
      const y = heightAt(x, z) - 0.15, rot = rng() * Math.PI * 2;
      trunks.push(x, y, z, rot, s, s * (0.95 + rng() * 0.15), s);
      leaves.push(x, y, z, rot, s, s * (0.95 + rng() * 0.15), s, tint(rng, 0.1));
    }
    trunks.finish(); leaves.finish();
    group.add(trunks.mesh, leaves.mesh);
    batches.push(trunks, leaves);
  }
  return { group, setDensity: (f) => batches.forEach((b) => b.setFraction(f)) };
}

export function createBushes(M, rng) {
  const geo = jitter(new THREE.IcosahedronGeometry(0.9, 1), 0.16, 50);
  gradientByHeight(geo, P.oakLow, P.oakHigh, -0.9, 0.9);
  const batch = new InstanceBatch(geo, M.foliage, 60, { name: 'Bushes' });
  for (const [x, z] of scatterPoints(rng, 60, 10, 150, (px, pz) => !isBlocked(px, pz, 2))) {
    const s = 0.7 + rng() * 0.9;
    batch.push(x, heightAt(x, z) + 0.25 * s, z, rng() * 6.28, s, s * 0.78, s, tint(rng, 0.14));
  }
  batch.finish();
  return { mesh: batch.mesh, setDensity: (f) => batch.setFraction(f) };
}

/** Grass tufts: five tapered blades per tuft, dark root to bright tip, normals pointing up for soft lighting. */
export function createGrass(M, rng) {
  const blades = 5, pos = [], col = [], nor = [];
  const root = new THREE.Color(0x2c5420), tip = new THREE.Color(0xa9c75c);
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + 0.4, h = 0.55 + (b % 3) * 0.18, w = 0.07;
    const cx = Math.cos(a), cz = Math.sin(a), sx = -cz, sz = cx; // outward and sideways axes
    const bx = cx * 0.06, bz = cz * 0.06;
    pos.push(bx - sx * w, 0, bz - sz * w, bx + sx * w, 0, bz + sz * w, bx + cx * 0.22, h, bz + cz * 0.22);
    col.push(root.r, root.g, root.b, root.r, root.g, root.b, tip.r, tip.g, tip.b);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const batch = new InstanceBatch(geo, M.grass, 7000, { castShadow: false, name: 'GrassTufts' });
  for (const [x, z] of scatterPoints(rng, 7000, 0, 105, (px, pz) => !isBlocked(px, pz, 0.8) && pathMask(px, pz) < 0.05, 40000)) {
    const s = 0.7 + rng() * 0.8;
    batch.push(x, heightAt(x, z), z, rng() * 6.28, s, s * (0.8 + rng() * 0.6), s, tint(rng, 0.16));
  }
  batch.finish();
  return { mesh: batch.mesh, setDensity: (f) => batch.setFraction(f) };
}
