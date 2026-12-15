import * as THREE from 'three';
import { InstanceBatch } from './InstanceBatch.js';
import { mergeGeometries, placed, jitter, gradientByHeight } from './GeometryUtils.js';
import { heightAt } from './Terrain.js';
import { LAYOUT, isBlocked } from './Layout.js';
import { scatterPoints } from './Vegetation.js';
import { P } from './Palette.js';

const _c = new THREE.Color();

function rockGeometry() {
  const g = jitter(new THREE.IcosahedronGeometry(1, 1), 0.17, 3); // non-indexed: flat, faceted faces
  gradientByHeight(g, P.rockLow, P.rockHigh, -1, 1);
  const col = g.attributes.color, nor = g.attributes.normal;
  const moss = new THREE.Color(P.moss);
  for (let i = 0; i < col.count; i++) { // moss on up-facing faces
    const k = Math.max(0, (nor.getY(i) - 0.45) / 0.55) * 0.85;
    _c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).lerp(moss, k);
    col.setXYZ(i, _c.r, _c.g, _c.b);
  }
  return g;
}

export function createRocks(M, rng) {
  const batch = new InstanceBatch(rockGeometry(), M.rock, 90, { name: 'Rocks' });
  const small = scatterPoints(rng, 75, 14, 200, (x, z) => !isBlocked(x, z, 1.5));
  const boulders = scatterPoints(rng, 12, 42, 100, (x, z) => !isBlocked(x, z, 4));
  const add = ([x, z], lo, hi) => {
    const s = lo + rng() * (hi - lo);
    const g = 0.92 + rng() * 0.16;
    batch.push(x, heightAt(x, z) + 0.2 * s, z, rng() * 6.28, s * (0.9 + rng() * 0.6), s * (0.55 + rng() * 0.35), s * (0.9 + rng() * 0.5), _c.setRGB(g, g, g * 0.98));
  };
  small.forEach((p) => add(p, 0.35, 1.3));
  boulders.forEach((p) => add(p, 2.2, 4.2));
  batch.finish();
  return { mesh: batch.mesh, setDensity: (f) => batch.setFraction(f) };
}

/** Ring of standing stones around a floating crystal: the "fantasy landmark" of the test scene. */
export function createShrine(M, rng) {
  const { x, z } = LAYOUT.shrine;
  const group = new THREE.Group(); group.name = 'Shrine';
  group.position.set(x, heightAt(x, z), z);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(5.9, 6.3, 0.7, 28), M.stoneDark);
  plinth.position.y = 0.05; plinth.castShadow = plinth.receiveShadow = true;
  group.add(plinth);

  const parts = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2, h = 3.4 + rng() * 1.6;
    const st = jitter(new THREE.CylinderGeometry(0.45, 0.78, h, 5), 0.09, 70 + i);
    parts.push(placed(st, [Math.cos(a) * 4.6, 0.4 + h / 2, Math.sin(a) * 4.6], [(rng() - 0.5) * 0.14, rng() * 6, (rng() - 0.5) * 0.14]));
    st.dispose();
  }
  const stones = new THREE.Mesh(mergeGeometries(parts), M.stone);
  parts.forEach((p) => p.dispose());
  stones.castShadow = stones.receiveShadow = true;
  group.add(stones);

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), M.crystal);
  crystal.scale.set(0.75, 1.5, 0.75);
  const light = new THREE.PointLight(P.crystal, 22, 16, 2); // no shadows: cheap accent light
  crystal.add(light);
  group.add(crystal);

  return {
    group,
    update(t) {
      crystal.rotation.y = t * 0.6;
      crystal.position.y = 2.8 + Math.sin(t * 1.4) * 0.2;
      light.intensity = 22 + Math.sin(t * 2.1) * 3;
    },
  };
}
