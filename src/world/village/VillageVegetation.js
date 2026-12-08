import * as THREE from 'three';
import { MeshBuilder } from './MeshBuilder.js';
import { ChunkedInstances, tintColor } from './ChunkedInstances.js';
import { fbm, smoothstep } from '../Noise.js';
import { jitter } from '../GeometryUtils.js';
import { heightAt, waterDepth, pathAt, riverX, riverHalf, waterLevel, WATER_Y, RIVER, BRIDGE, onBridge, BOUNDS } from './VillageMap.js';

const lerpC = (a, b, t, out) => out.set(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1));
const grad = (lo, hi, y0, y1) => { const c2 = new THREE.Color(hi); return (lx, ly, lz, nx, ny, nz, out) => out.set(lo).lerp(c2, THREE.MathUtils.smoothstep(ly, y0, y1)); };

// ---- tree / plant geometries (vertex coloured, trunk + crown in ONE geometry => one draw call per cell) ----------
function oakGeo(rng) {
  const b = new MeshBuilder(rng, 0.06);
  b.cyl(0, 1.2, 0, 0.3, 0.46, 2.5, 7, grad(0x4b3523, 0x6a4d33, 0, 2.5));
  b.cyl(0.45, 2.6, 0.1, 0.1, 0.18, 1.3, 5, 0x5a4029, [0, 0, -0.9]);
  const crown = grad(0x2f8a35, 0x95d94f, 2.0, 6.4);
  for (const [r, x, y, z] of [[2.1, 0, 3.7, 0], [1.5, 1.35, 3.2, 0.5], [1.55, -1.25, 3.3, -0.6], [1.45, 0.3, 4.9, -0.3], [1.3, -0.4, 3.0, 1.3], [1.2, 0.9, 4.2, 1.0]])
    b.blob(x, y, z, r, 1, crown, { jit: 0.2, seed: (x * 7 + y * 3) | 0, tint: 0.07 });
  return b.toGeometry();
}
function pineGeo(rng) {
  const b = new MeshBuilder(rng, 0.05);
  b.cyl(0, 0.9, 0, 0.16, 0.3, 1.9, 6, 0x4b3523);
  const tiers = [[2.2, 2.2, 1.9], [1.8, 2.1, 3.0], [1.45, 2.0, 4.1], [1.1, 1.9, 5.1], [0.7, 1.7, 6.0]];
  tiers.forEach(([r, h, y], i) => b.cone(0, y + h / 2 - 0.4, 0, r, h, 7, grad(0x1a6a52, 0x3f9d66, y - 0.4, y + h - 0.4), [0, i * 0.7, 0], 0.07));
  b.cone(0, 7.2, 0, 0.4, 1.5, 6, 0x4aa86e);
  return b.toGeometry();
}
function birchGeo(rng) {
  const b = new MeshBuilder(rng, 0.05);
  b.cyl(0, 1.7, 0, 0.14, 0.22, 3.6, 6, (lx, ly, lz, nx, ny, nz, out) => out.set(Math.sin(ly * 9) > 0.7 ? 0x4a4a46 : 0xe9e5d8));
  const crown = grad(0x8cc83f, 0xd7ee6a, 3.0, 6.2);
  for (const [r, x, y, z] of [[1.3, 0, 4.4, 0], [1.0, 0.7, 3.7, 0.3], [1.0, -0.6, 3.9, -0.4], [0.95, 0.1, 5.4, 0.1]]) b.blob(x, y, z, r, 1, crown, { jit: 0.2, seed: (x * 5 + y) | 0, scl: [1, 1.25, 1] });
  return b.toGeometry();
}
function bushGeo(rng, flowering) {
  const b = new MeshBuilder(rng, 0.06), crown = grad(0x2f8a35, 0x8fd44c, -0.2, 1.0);
  b.blob(0, 0.45, 0, 0.85, 1, crown, { jit: 0.2, seed: 2, scl: [1.15, 0.8, 1] });
  b.blob(0.6, 0.35, 0.3, 0.55, 1, crown, { jit: 0.2, seed: 3 });
  if (flowering) for (let i = 0; i < 8; i++) b.blob(Math.cos(i * 2.4) * 0.8, 0.75 + (i % 3) * 0.15, Math.sin(i * 2.4) * 0.7, 0.1, 0, [0xff6f91, 0xffffff, 0xffd447][i % 3], { jit: 0.2, seed: i });
  return b.toGeometry();
}
function rockGeo(seed) {
  const g = jitter(new THREE.IcosahedronGeometry(1, 1), 0.2, seed), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  const lo = new THREE.Color(0x8b8b86), hi = new THREE.Color(0xd0d0ca), moss = new THREE.Color(0x6aa046), n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    c.copy(lo).lerp(hi, THREE.MathUtils.smoothstep(p.getY(i), -0.6, 1.0));
    c.lerp(moss, Math.max(0, n.getY(i) - 0.55) * 0.5 * (0.5 + fbm(p.getX(i) * 3, p.getZ(i) * 3, 2, seed)));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function tuftGeo(rng) {
  const pos = [], col = [], nor = [], root = new THREE.Color(0x2b6a2a), tip = new THREE.Color(0xa6dc55);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng() * 0.8, h = 0.5 + rng() * 0.55, w = 0.055 + rng() * 0.03, lean = 0.12 + rng() * 0.22;
    const cx = Math.cos(a), cz = Math.sin(a), sx = -cz, sz = cx, bx = cx * 0.07, bz = cz * 0.07;
    pos.push(bx - sx * w, 0, bz - sz * w, bx + sx * w, 0, bz + sz * w, bx + cx * lean, h, bz + cz * lean);
    col.push(root.r, root.g, root.b, root.r, root.g, root.b, tip.r, tip.g, tip.b);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
function reedGeo(rng) {
  const b = new MeshBuilder(rng, 0.05);
  for (const [x, z, h, t] of [[0, 0, 1.7, 0.05], [0.18, 0.1, 1.4, -0.1], [-0.15, 0.12, 1.2, 0.08]]) {
    b.cone(x, h / 2, z, 0.035, h, 4, 0x6aa040, [t, 0, t]);
    b.cyl(x + t * h * 0.5, h * 0.9, z, 0.055, 0.055, 0.3, 5, 0x6b4426, [t, 0, t]);
  }
  return b.toGeometry();
}

// ---- scatter helpers -------------------------------------------------------------------------------------------
const slopeAt = (x, z) => Math.hypot(heightAt(x + 0.8, z) - heightAt(x - 0.8, z), heightAt(x, z + 0.8) - heightAt(x, z - 0.8)) / 1.6;
const dry = (x, z, m = 0.8) => waterDepth(x, z) < -m && !onBridge(x, z, 1.5);

export function createVegetation({ rng, M, collision, flowerSpots = [] }) {
  const group = new THREE.Group(); group.name = 'Vegetation';
  const sets = { trees: [], rocks: [], grass: [], flowers: [] };
  const blocked = (x, z, r) => collision.overlapsCircle(x, z, r);
  const mk = (geo, mat, opt, kind) => { const s = new ChunkedInstances(geo, mat, opt); sets[kind].push(s); group.add(s.group); return s; };
  const R = (a, b) => a + (b - a) * rng();

  // ---- trees ----
  const species = [
    { geo: oakGeo(rng), n: 78, s: [0.9, 1.5], r: 0.5, crown: 2.6, low: 2.2, top: 6.6, ok: (x, z, e) => e < 70 && (fbm(x * 0.04 + 3, z * 0.04, 3, 6) > 0.5 || rng() < 0.05) },
    { geo: pineGeo(rng), n: 250, s: [0.9, 2.0], r: 0.55, crown: 1.7, low: 1.6, top: 8.0, ok: (x, z, e) => e > 38 || x > riverX(z) + 12 || x < -40 },
    { geo: birchGeo(rng), n: 52, s: [0.9, 1.4], r: 0.35, crown: 1.5, low: 3.0, top: 6.8, ok: (x, z, e) => e < 80 && fbm(x * 0.05 + 9, z * 0.05 - 4, 3, 2) > 0.52 },
  ];
  for (const sp of species) {
    const inst = mk(sp.geo, M.foliage, { castShadow: true, cell: 48, name: 'Trees' }, 'trees');
    let placed = 0;
    for (let tries = 0; placed < sp.n && tries < sp.n * 120; tries++) {
      const a = rng() * Math.PI * 2, e = 12 + 118 * Math.sqrt(rng()), x = BOUNDS.cx + Math.cos(a) * e, z = BOUNDS.cz + Math.sin(a) * e;
      if (!sp.ok(x, z, e) || !dry(x, z, 1.0) || pathAt(x, z) > 0.12 || slopeAt(x, z) > 0.75 || blocked(x, z, 1.6)) continue;
      const s = R(sp.s[0], sp.s[1]) * (e > 85 ? 1.3 : 1);
      inst.add(x, heightAt(x, z) - 0.2, z, rng() * 6.28, s, s * R(0.92, 1.18), s, tintColor(rng, 0.07, 0.07, 0.07));
      if (e < 95) { const gy = heightAt(x, z); collision.circle(x, z, sp.r * s, gy + 5, -9); collision.canopy(x, z, sp.crown * s, gy + sp.top * s, gy + sp.low * s); }
      placed++;
    }
    inst.build();
  }
  for (const flowering of [false, true]) {
    const inst = mk(bushGeo(rng, flowering), M.foliage, { castShadow: true, cell: 48, name: 'Bushes' }, 'trees');
    for (let i = 0, n = flowering ? 50 : 130; i < n * 60 && inst.total < n; i++) {
      const x = BOUNDS.cx + R(-75, 80), z = BOUNDS.cz + R(-75, 75);
      if (!dry(x, z, 0.8) || pathAt(x, z) > 0.1 || slopeAt(x, z) > 0.6 || blocked(x, z, 1.2)) continue;
      const s = R(0.8, 1.5); inst.add(x, heightAt(x, z) - 0.05, z, rng() * 6.28, s, s * R(0.8, 1.1), s, tintColor(rng, 0.08, 0.06, 0.08));
      if (s > 1) collision.circle(x, z, 0.7 * s, heightAt(x, z) + 0.9, -9);
    }
    inst.build();
  }

  // ---- rocks (banks, waterfall, scattered) ----
  const rockGeos = [rockGeo(3), rockGeo(8), rockGeo(21)];
  const rockSets = rockGeos.map((g) => mk(g, M.rock, { castShadow: true, cell: 48, name: 'Rocks' }, 'rocks'));
  const addRock = (x, y, z, s, collide = true) => {
    const k = (rng() * 3) | 0, gc = 0.92 + rng() * 0.14;
    rockSets[k].add(x, y, z, rng() * 6.28, s * R(0.9, 1.5), s * R(0.55, 0.9), s * R(0.9, 1.4), new THREE.Color(gc, gc, gc * 0.99));
    if (collide && s > 0.9) collision.circle(x, z, s * 0.95, y + s * 0.8, y - 1);
  };
  for (let i = 0; i < 90; i++) { // river banks
    const z = R(-62, 100), side = rng() < 0.5 ? -1 : 1, x = riverX(z) + side * (riverHalf(z) + R(0.3, 3.0));
    if (onBridge(x, z, 3) || pathAt(x, z) > 0.2 || blocked(x, z, 1)) continue;
    addRock(x, heightAt(x, z) + 0.1, z, R(0.5, 1.7));
  }
  for (let i = 0; i < 26; i++) { // stones in the stream
    const z = R(-60, 95), x = riverX(z) + R(-0.7, 0.7) * riverHalf(z);
    if (onBridge(x, z, 3)) continue;
    addRock(x, WATER_Y - 0.15, z, R(0.45, 1.0), false);
  }
  for (let i = 0; i < 18; i++) { // flanking the waterfall
    const z = R(-84, -66), side = rng() < 0.5 ? -1 : 1, x = riverX(z) + side * (riverHalf(z) + R(1.2, 8));
    addRock(x, heightAt(x, z) + 0.2, z, R(1.8, 4.6), false);
  }
  for (let i = 0; i < 40; i++) { // scattered boulders
    const a = rng() * 6.28, e = 14 + rng() * 80, x = BOUNDS.cx + Math.cos(a) * e, z = BOUNDS.cz + Math.sin(a) * e;
    if (!dry(x, z, 1) || pathAt(x, z) > 0.15 || blocked(x, z, 2)) continue;
    addRock(x, heightAt(x, z) + 0.15, z, R(0.7, 2.4));
  }
  rockSets.forEach((r) => r.build());

  // ---- grass: dense in the village, thinner outward ----
  const tufts = mk(tuftGeo(rng), M.grass, { cell: 32, name: 'Grass' }, 'grass');
  for (let i = 0; i < 90000 && tufts.total < 26000; i++) {
    const x = BOUNDS.cx + R(-82, 82), z = BOUNDS.cz + R(-78, 80), e = Math.hypot(x - 5, z - 0);
    const dens = (1 - smoothstep(34, 88, e) * 0.78) * (0.55 + 0.9 * fbm(x * 0.07, z * 0.07, 2, 12));
    if (rng() > dens || !dry(x, z, 0.35) || pathAt(x, z) > 0.1 || slopeAt(x, z) > 0.7 || blocked(x, z, 0.45)) continue;
    const s = R(0.75, 1.5);
    tufts.add(x, heightAt(x, z) - 0.03, z, rng() * 6.28, s, s * R(0.8, 1.5), s, tintColor(rng, 0.14, 0.1, 0.18));
  }
  tufts.build();

  // ---- flowers (patches + around houses), pebbles, reeds, lilies ----
  const palette = [0xff6f91, 0xffd447, 0xffffff, 0xb07cff, 0xff8a3c, 0x7fd4ff].map((h) => new THREE.Color(h));
  const flowerGeo = new THREE.OctahedronGeometry(0.11, 0); flowerGeo.scale(1, 0.55, 1);
  const fl = mk(flowerGeo, M.flower, { cell: 32, name: 'Flowers' }, 'flowers');
  const centers = [...flowerSpots.map((p) => [p[0], p[1], 2.2]), ...Array.from({ length: 70 }, () => [BOUNDS.cx + R(-60, 70), BOUNDS.cz + R(-55, 65), R(2, 4)])];
  for (const [cx, cz, rad] of centers) {
    const base = palette[(rng() * palette.length) | 0], alt = palette[(rng() * palette.length) | 0];
    for (let k = 0, n = (R(14, 38)) | 0; k < n; k++) {
      const a = rng() * 6.28, d = rad * Math.sqrt(rng()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      if (!dry(x, z, 0.4) || pathAt(x, z) > 0.2 || blocked(x, z, 0.3)) continue;
      fl.add(x, heightAt(x, z) + 0.1, z, rng() * 6.28, R(0.8, 1.5), R(0.9, 1.4), R(0.8, 1.5), rng() < 0.7 ? base : alt);
    }
  }
  fl.build();

  const pebGeo = jitter(new THREE.IcosahedronGeometry(0.14, 0), 0.035, 5);
  const peb = mk(pebGeo, M.flower, { cell: 40, name: 'Pebbles' }, 'rocks');
  for (let i = 0; i < 60000 && peb.total < 1700; i++) {
    const x = BOUNDS.cx + R(-75, 80), z = BOUNDS.cz + R(-72, 78), pm = pathAt(x, z), wd = waterDepth(x, z);
    const near = (pm > 0.05 && pm < 0.7) || (wd > -0.7 && wd < 0.25);
    if (!near || onBridge(x, z, 1) || blocked(x, z, 0.2)) continue;
    const g = R(0.62, 0.95); peb.add(x, heightAt(x, z) + 0.05, z, rng() * 6.28, R(0.6, 1.5), R(0.5, 1), R(0.6, 1.5), new THREE.Color(g, g, g * 0.97));
  }
  peb.build();

  const reeds = mk(reedGeo(rng), M.foliage, { cell: 64, name: 'Reeds' }, 'grass');
  for (let i = 0; i < 700 && reeds.total < 300; i++) {
    const z = R(-62, 105), side = rng() < 0.5 ? -1 : 1, x = riverX(z) + side * (riverHalf(z) + R(-0.4, 0.9));
    if (onBridge(x, z, 2) || waterDepth(x, z) < -0.7 || waterDepth(x, z) > 0.55) continue;
    const s = R(0.8, 1.4); reeds.add(x, heightAt(x, z) - 0.05, z, rng() * 6.28, s, s * R(0.9, 1.3), s, tintColor(rng, 0.1, 0.08, 0.1));
  }
  reeds.build();

  const padGeo = new THREE.CircleGeometry(0.5, 9, 0.5, Math.PI * 1.85); padGeo.rotateX(-Math.PI / 2);
  const padCol = new Float32Array(padGeo.attributes.position.count * 3).fill(0); for (let i = 0; i < padCol.length; i += 3) { padCol[i] = 0.2; padCol[i + 1] = 0.62; padCol[i + 2] = 0.2; }
  padGeo.setAttribute('color', new THREE.BufferAttribute(padCol, 3));
  const pads = mk(padGeo, M.pad, { cell: 80, castShadow: false, name: 'LilyPads' }, 'grass');
  const lilyF = new THREE.OctahedronGeometry(0.13, 0); lilyF.scale(1, 0.7, 1);
  const lilies = mk(lilyF, M.flower, { cell: 80, name: 'LilyFlowers' }, 'grass');
  for (let i = 0; i < 600 && pads.total < 90; i++) {
    const z = R(-55, 100), x = riverX(z) + R(-0.9, 0.9) * riverHalf(z);
    if (onBridge(x, z, 2) || waterDepth(x, z) < 0.45) continue;
    const s = R(0.7, 1.4); pads.add(x, WATER_Y + 0.16, z, rng() * 6.28, s);
    if (rng() < 0.4) lilies.add(x, WATER_Y + 0.24, z, 0, 1, 1, 1, rng() < 0.6 ? palette[0] : palette[2]);
  }
  pads.build(); lilies.build();

  return {
    group,
    setQuality(v) {
      sets.trees.forEach((s) => s.setFraction(v.density));
      sets.grass.forEach((s) => s.setFraction(s.name === 'Grass' ? v.grass : 1));
      sets.flowers.forEach((s) => s.setFraction(Math.max(0.3, v.grass)));
    },
    update(t) { M.wind.value = t; },
  };
}
