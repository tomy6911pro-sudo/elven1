import { MeshBuilder } from './MeshBuilder.js';
import { HOUSES, PATHS, heightAt, waterDepth, nearestPathPoint } from './VillageMap.js';
import { hash2 } from '../Noise.js';

const K = { wood: 0x8b5a2b, woodL: 0xb07a43, woodD: 0x4a3320, iron: 0x3a2a1c, stone: 0xa6a59d, stoneD: 0x86857e, hay: 0xe0c25a, hayD: 0xc9a644, glow: 0xffd27a, red: 0xd9503a };

function barrel(b, x, z, y, s = 1) {
  b.push(x, y, z, 0);
  b.cyl(0, 0.24 * s, 0, 0.44 * s, 0.38 * s, 0.5 * s, 8, K.wood); b.cyl(0, 0.72 * s, 0, 0.38 * s, 0.44 * s, 0.46 * s, 8, K.wood);
  for (const hy of [0.12, 0.48, 0.84]) b.cyl(0, hy * s, 0, 0.465 * s, 0.465 * s, 0.07 * s, 8, K.iron, undefined, 0);
  b.cyl(0, 0.96 * s, 0, 0.36 * s, 0.36 * s, 0.03, 8, K.woodL);
  b.pop();
}
function crate(b, x, z, y, rot = 0, s = 0.85) {
  b.push(x, y, z, rot); b.box(0, s / 2, 0, s, s, s, K.woodL);
  for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(px * s / 2, s / 2, pz * s / 2, 0.09, s + 0.02, 0.09, K.woodD);
  b.box(0, s + 0.01, 0, s * 0.9, 0.04, 0.12, K.woodD); b.pop();
}
function lamp(b, g, x, z, y, rot = 0) {
  b.push(x, y, z, rot); g.push(x, y, z, rot);
  b.cyl(0, 1.7, 0, 0.07, 0.1, 3.4, 6, K.woodD); b.box(0.3, 3.3, 0, 0.7, 0.07, 0.07, K.woodD); b.box(0.1, 3.05, 0, 0.5, 0.05, 0.05, K.woodD, [0, 0, 0.7]);
  b.box(0.62, 3.0, 0, 0.34, 0.07, 0.34, K.iron, [0, 0, 0.12]); b.box(0.62, 3.46, 0, 0.3, 0.08, 0.3, K.iron, [0, 0, 0.12]);
  b.box(0.62, 3.0, 0, 0.36, 0.42, 0.36, 0x2b2c31, [0, 0, 0.12]); g.box(0.62, 3.2, 0, 0.26, 0.34, 0.26, K.glow, [0, 0, 0.12], 0);
  b.pop(); g.pop();
}
function hayStack(b, x, z, y, s = 1) {
  b.push(x, y, z, 0); b.blob(0, 0.9 * s, 0, 1.2 * s, 1, K.hay, { jit: 0.2, scl: [1, 1.05, 1], seed: 11 });
  b.cone(0, 2.15 * s, 0, 0.7 * s, 1.2 * s, 7, K.hayD); b.pop();
}
function logs(b, x, z, y, rot) {
  b.push(x, y, z, rot);
  for (let r = 0; r < 3; r++) { const n = 4 - r; for (let i = 0; i < n; i++) b.cyl((i - (n - 1) / 2) * 0.8, 0.22 + r * 0.38, 0, 0.21, 0.21, 2.3, 7, 0x8a5a33, [Math.PI / 2, 0, 0]); }
  b.pop();
}
function planks(b, x, z, y, rot, n = 6) {
  b.push(x, y, z, rot);
  for (let i = 0; i < n; i++) b.box(i * 0.3, 1.3, 0.02 * i, 0.27, 2.6 + (i % 2) * 0.15, 0.07, [0x9a6a3c, 0x7d5230, 0xa87a46][i % 3], [0.09, 0, 0], 0.05);
  b.pop();
}
function well(b, x, z, y) {
  b.push(x, y, z, 0);
  b.cyl(0, 0.45, 0, 1.05, 1.1, 0.9, 10, (lx, ly, lz, nx, ny, nz, out) => out.set(K.stone).multiplyScalar(0.8 + 0.34 * hash2(Math.floor(Math.atan2(lz, lx) * 3), Math.floor(ly * 3.3), 4)));
  b.cyl(0, 0.93, 0, 0.85, 0.85, 0.05, 10, 0x2f6c92, undefined, 0);
  for (const s of [-1, 1]) b.box(s * 1.0, 1.5, 0, 0.14, 2.2, 0.14, K.woodD);
  b.box(0, 2.55, 0, 2.4, 0.12, 0.14, K.woodD);
  for (const s of [-1, 1]) b.box(0, 2.95, s * 0.5, 2.7, 0.1, 1.15, K.red, [-s * 0.55, 0, 0]);
  b.cyl(0.0, 1.9, 0, 0.14, 0.14, 0.3, 7, K.wood); b.pop();
}
function cart(b, x, z, y, rot) {
  b.push(x, y, z, rot);
  b.box(0, 0.95, 0, 2.8, 0.18, 1.5, K.woodL);
  for (const s of [-1, 1]) { b.box(0, 1.25, s * 0.72, 2.8, 0.45, 0.08, K.wood); }
  b.box(-1.36, 1.25, 0, 0.08, 0.45, 1.5, K.wood); b.box(1.36, 1.25, 0, 0.08, 0.45, 1.5, K.wood);
  for (const s of [-1, 1]) { b.cyl(0.2, 0.62, s * 0.88, 0.6, 0.6, 0.12, 10, K.wood, [Math.PI / 2, 0, 0]); b.cyl(0.2, 0.62, s * 0.88, 0.12, 0.12, 0.16, 6, K.iron, [Math.PI / 2, 0, 0]); b.box(0.2, 0.62, s * 0.88, 1.1, 0.1, 0.14, K.woodD); b.box(0.2, 0.62, s * 0.88, 0.1, 1.1, 0.14, K.woodD); }
  b.box(-2.2, 0.8, 0.4, 2.0, 0.08, 0.1, K.woodD, [0, 0, -0.18]); b.box(-2.2, 0.8, -0.4, 2.0, 0.08, 0.1, K.woodD, [0, 0, -0.18]);
  b.blob(0, 1.45, 0, 0.9, 1, K.hay, { jit: 0.2, scl: [1.4, 0.55, 0.8], seed: 4 });
  b.pop();
}
function sign(b, x, z, y, rot) {
  b.push(x, y, z, rot); b.box(0, 1.3, 0, 0.16, 2.6, 0.16, K.woodD);
  b.box(0.45, 2.25, 0.1, 1.3, 0.34, 0.07, K.woodL, [0, 0.1, 0]); b.box(-0.4, 1.8, 0.1, 1.1, 0.34, 0.07, K.woodL, [0, -0.2, 0]); b.pop();
}
function fence(b, pts, colliders) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), rot = Math.atan2(-dz, dx);
    const n = Math.max(1, Math.round(len / 1.8));
    for (let k = 0; k <= n; k++) {
      const x = ax + dx * k / n, z = az + dz * k / n, y = heightAt(x, z);
      b.push(x, y, z, rot); b.box(0, 0.62, 0, 0.17, 1.25 + (k % 2) * 0.08, 0.17, K.woodD); b.pop();
    }
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = heightAt(mx, mz);
    b.push(mx, my, mz, rot); b.box(0, 0.42, 0, len, 0.1, 0.07, K.wood, [0, 0, (heightAt(bx, bz) - heightAt(ax, az)) / len]); b.box(0, 0.88, 0, len, 0.1, 0.07, K.wood, [0, 0, (heightAt(bx, bz) - heightAt(ax, az)) / len]); b.pop();
    colliders.push({ type: 'box', x: mx, z: mz, hx: len / 2 + 0.1, hz: 0.14, rot, top: my + 1.2, base: my - 1 });
  }
}

export function buildProps(rng, houseDoors) {
  const b = new MeshBuilder(rng, 0.05), g = new MeshBuilder(rng, 0), colliders = [];
  const addC = (o) => colliders.push(o);
  const at = (h, lx, lz) => { const c = Math.cos(h.rot), s = Math.sin(h.rot); const x = h.x + lx * c + lz * s, z = h.z - lx * s + lz * c; return [x, z, heightAt(x, z)]; };
  const H = Object.fromEntries(HOUSES.map((h) => [h.id, h]));
  const circ = (x, z, r, y, hgt, noCam = false) => addC({ type: 'circle', x, z, r, top: y + hgt, base: y - 1, flags: noCam ? { noCam: true } : undefined });
  const boxc = (x, z, hx, hz, rot, y, hgt) => addC({ type: 'box', x, z, hx, hz, rot, top: y + hgt, base: y - 1 });

  // --- house dressing (positions in each house's local frame) ---
  { let [x, z, y] = at(H.A, -4.3, 4.6); barrel(b, x, z, y); circ(x, z, 0.48, y, 1);
    [x, z, y] = at(H.A, -3.5, 5.0); barrel(b, x, z, y, 0.9); circ(x, z, 0.45, y, 1);
    [x, z, y] = at(H.A, 5.3, 1.0); planks(b, x, z, y, H.A.rot + Math.PI / 2 + 0.1); boxc(x, z + 0.0, 0.3, 1.0, H.A.rot + Math.PI / 2, y, 2.4);
    [x, z, y] = at(H.A, 4.6, 4.9); crate(b, x, z, y, 0.3); boxc(x, z, 0.5, 0.5, 0.3, y, 0.9); }
  { let [x, z, y] = at(H.B, 2.9, 3.9); crate(b, x, z, y, 0.5); boxc(x, z, 0.5, 0.5, 0.5, y, 0.9);
    [x, z, y] = at(H.B, 3.5, 3.4); crate(b, x, z, y, 0.2, 0.7); boxc(x, z, 0.4, 0.4, 0.2, y, 0.7);
    [x, z, y] = at(H.B, -3.0, 3.7); barrel(b, x, z, y); circ(x, z, 0.48, y, 1);
    fence(b, [at(H.B, 4.4, 3.2), at(H.B, 4.4, 8.0), at(H.B, 0.4, 8.0)].map((p) => [p[0], p[1]]), colliders);
    fence(b, [at(H.B, -4.4, 3.2), at(H.B, -4.4, 8.0), at(H.B, -1.6, 8.0)].map((p) => [p[0], p[1]]), colliders); }
  { let [x, z, y] = at(H.C, -6.4, -2.0); logs(b, x, z, y, H.C.rot + 0.3); boxc(x, z, 1.2, 1.2, H.C.rot, y, 1.2);
    [x, z, y] = at(H.C, 5.8, 4.2); barrel(b, x, z, y); circ(x, z, 0.48, y, 1);
    [x, z, y] = at(H.C, 6.6, 4.6); barrel(b, x, z, y, 0.85); circ(x, z, 0.42, y, 1); }
  { let [x, z, y] = at(H.D, 3.4, 3.4); barrel(b, x, z, y); circ(x, z, 0.48, y, 1);
    [x, z, y] = at(H.D, 4.2, 3.0); crate(b, x, z, y, 0.4); boxc(x, z, 0.5, 0.5, 0.4, y, 0.9);
    [x, z, y] = at(H.D, 4.2, 3.0); y += 0.85; crate(b, x, z, y, 0.9, 0.6); }
  { let [x, z, y] = at(H.E, 2.0, 7.4); cart(b, x, z, y, H.E.rot + 0.5); boxc(x, z, 1.5, 0.8, H.E.rot + 0.5, y, 1.4);
    [x, z, y] = at(H.E, -3.8, 6.4); hayStack(b, x, z, y); circ(x, z, 1.35, y, 2.2);
    [x, z, y] = at(H.E, 4.4, 5.0); barrel(b, x, z, y); circ(x, z, 0.48, y, 1);
    [x, z, y] = at(H.E, -4.6, 4.8); barrel(b, x, z, y, 0.9); circ(x, z, 0.45, y, 1);
    fence(b, [at(H.E, -10.6, 5.2), at(H.E, -17, 5.2), at(H.E, -17, -5.6), at(H.E, -10.6, -5.6)].map((p) => [p[0], p[1]]), colliders);
    [x, z, y] = at(H.E, -14, 0); hayStack(b, x, z, y, 0.8); circ(x, z, 1.1, y, 2); }

  // --- village furniture ---
  { const y = heightAt(-4.5, 17); well(b, -4.5, 17, y); circ(-4.5, 17, 1.2, y, 1.1);
    const sy = heightAt(10.6, 25.2); sign(b, 10.6, 25.2, sy, 0.6); circ(10.6, 25.2, 0.2, sy, 2.6, true); }

  // lamp posts: beside the roads and at every door
  const lamps = [];
  const tryLamp = (x, z, rot) => {
    if (waterDepth(x, z) > -0.5) return;
    for (const l of lamps) if (Math.hypot(l[0] - x, l[1] - z) < 8) return;
    lamps.push([x, z, rot]);
  };
  for (const d of houseDoors) { const p = nearestPathPoint(d.x, d.z); if (p) tryLamp(d.x + d.fx * 0.5 - d.fz * 2.6, d.z + d.fz * 0.5 + d.fx * 2.6, Math.atan2(d.fx, d.fz)); }
  for (const P of PATHS) {
    let acc = 0;
    for (let i = 0; i < P.pts.length - 1; i++) {
      const [ax, az] = P.pts[i], [bx, bz] = P.pts[i + 1], len = Math.hypot(bx - ax, bz - az);
      for (let t = 6 - acc; t < len; t += 16) {
        const u = t / len, nx = -(bz - az) / len, nz = (ax - bx) / len, side = (lamps.length & 1) ? 1 : -1;
        tryLamp(ax + (bx - ax) * u + nx * 2.5 * side, az + (bz - az) * u + nz * 2.5 * side, Math.atan2(-nx * side, -nz * side));
      }
      acc = (acc + len) % 16;
    }
  }
  for (const [x, z, rot] of lamps) { const y = heightAt(x, z); lamp(b, g, x, z, y, rot); circ(x, z, 0.2, y, 3.4, true); }

  return { solid: b.toGeometry(), glow: g.toGeometry(), colliders,
    lampPositions: lamps.map(([x, z]) => [x, heightAt(x, z) + 3.15, z]) };
}
