import { MeshBuilder } from './MeshBuilder.js';
import { BRIDGE, deckY, heightAt, WATER_Y } from './VillageMap.js';

const K = { plank: 0xb98350, plankD: 0x9a6a3c, post: 0x5a3a22, beam: 0x6a4428, stone: 0xa6a59d };

/** Arched wooden footbridge across the river (single merged mesh) plus rail colliders. */
export function buildBridge(rng) {
  const b = new MeshBuilder(rng, 0.07), colliders = [];
  const { x0, x1, z, halfW } = BRIDGE, len = x1 - x0, step = 0.62, n = Math.ceil(len / step);
  for (let i = 0; i < n; i++) { // deck planks follow the arch
    const xa = x0 + i * step, xb = Math.min(x1, xa + step), xm = (xa + xb) / 2, ya = deckY(xa), yb = deckY(xb), ym = (ya + yb) / 2;
    b.box(xm, ym - 0.07, z, xb - xa - 0.03, 0.14, halfW * 2 + 0.2, i % 2 ? K.plank : K.plankD, [0, 0, Math.atan2(yb - ya, xb - xa)]);
  }
  for (const s of [-1, 1]) { // stringers, railings, posts
    const zz = z + s * (halfW + 0.02);
    for (let i = 0; i < n; i++) {
      const xa = x0 + i * step, xb = Math.min(x1, xa + step), ya = deckY(xa), yb = deckY(xb), ang = Math.atan2(yb - ya, xb - xa), xm = (xa + xb) / 2, ym = (ya + yb) / 2;
      b.box(xm, ym - 0.32, zz, xb - xa + 0.02, 0.3, 0.16, K.beam, [0, 0, ang]);
      b.box(xm, ym + 0.98, zz, xb - xa + 0.03, 0.11, 0.12, K.post, [0, 0, ang]);
      b.box(xm, ym + 0.52, zz, xb - xa + 0.03, 0.08, 0.1, K.post, [0, 0, ang]);
    }
    for (let k = 0; k <= 8; k++) { const x = x0 + (len * k) / 8, y = deckY(x); b.box(x, y + 0.55, zz, 0.2, 1.25, 0.2, K.post); b.box(x, y + 1.2, zz, 0.28, 0.1, 0.28, K.beam); }
    colliders.push({ type: 'box', x: (x0 + x1) / 2, z: zz, hx: len / 2 - 0.2, hz: 0.16, rot: 0, top: 3.3, base: -99 });
  }
  for (const side of [x0 + 3.0, x1 - 3.0, (x0 + x1) / 2]) for (const s of [-1, 1]) { // piles into the water
    const y0 = deckY(side); b.cyl(side, (y0 + WATER_Y - 1.4) / 2, z + s * (halfW - 0.25), 0.2, 0.24, y0 - WATER_Y + 1.4, 7, K.post);
  }
  for (const [x, dir] of [[x0, -1], [x1, 1]]) { // stone abutments hide the seam with the bank
    const gy = heightAt(x, z);
    b.box(x - dir * 0.2, gy - 0.1, z, 1.2, 0.9, halfW * 2 + 0.9, K.stone);
  }
  return { geometry: b.toGeometry(), colliders };
}
