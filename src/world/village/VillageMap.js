import { fbm, smoothstep } from '../Noise.js';

// Single source of truth for the village geography: ground height, river, waterfall, paths, house sites.
// Everything (terrain mesh, collisions, scatter rules, camera) queries these functions, so they always agree.

export const WATER_Y = -0.45;
export const BOUNDS = { cx: 10, cz: 6, r: 80 };            // soft playable ellipse; mountains close the valley beyond it
export const RIVER = { z0: -100, z1: 116 };
export const FALL = { z0: -70, z1: -82, lift: 19.8 };      // the river bed climbs here: that slope IS the waterfall

export const riverX = (z) => 26 + 8 * Math.sin(z * 0.042 + 0.4) + 2.5 * Math.sin(z * 0.11 + 1.7);
export const riverHalf = (z) => (4.2 + 0.9 * Math.sin(z * 0.08 + 0.5) + 0.5 * Math.sin(z * 0.21)) * (z < FALL.z0 ? 0.8 : 1);
export const bedLift = (z) => smoothstep(FALL.z0, FALL.z1, z) * FALL.lift;
export const waterLevel = (z) => WATER_Y + bedLift(z);

function baseHeight(x, z) {
  const e = Math.hypot(x - BOUNDS.cx, z - BOUNDS.cz);
  const m = smoothstep(70, 135, e);
  const gentle = (fbm(x * 0.028 + 4, z * 0.028 - 3, 3, 1) - 0.5) * 2.4 * (1 - 0.6 * m) + 1.4;
  const ridge = 1 - Math.abs(2 * fbm(x * 0.011 + 20, z * 0.011 + 5, 4, 3) - 1);
  const mount = m * (16 + 54 * Math.pow(ridge, 1.2) + 10 * fbm(x * 0.03, z * 0.03, 3, 8));
  const cliff = (1 - smoothstep(0, 34, Math.abs(x - 22))) * smoothstep(-64, -82, z) * 21;
  const fine = (fbm(x * 0.12, z * 0.12, 2, 2) - 0.5) * 0.35;
  return gentle + mount + cliff + fine;
}

/** Terrain height with the river channel carved in (bowl-shaped bed, bank rising to the land). */
export function terrainHeight(x, z) {
  let h = baseHeight(x, z);
  if (z > RIVER.z0 && z < RIVER.z1) {
    const w = riverHalf(z), rd = Math.abs(x - riverX(z)), wl = waterLevel(z);
    if (rd <= w) { const q = rd / w; h = wl - 1.1 * (1 - q * q); }
    else if (rd < w + 3.2) h = wl + (h - wl) * smoothstep(w, w + 3.2, rd);
  }
  return h;
}

// Fast sampling grid, filled once by createTerrain(): bilinear lookups that match the rendered mesh exactly and cost
// almost nothing, so scattering tens of thousands of plants (and per-frame player queries) stays cheap on phones.
let G = null;
export function setSampleGrid(size, seg, h, pm) { G = { size, seg, h, pm, step: size / seg }; }
function sample(arr, x, z) {
  const u = (x + G.size / 2) / G.step, v = (z + G.size / 2) / G.step, n = G.seg;
  if (u < 0 || v < 0 || u >= n || v >= n) return null;
  const i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, w = n + 1, k = j * w + i;
  return (arr[k] * (1 - fx) + arr[k + 1] * fx) * (1 - fz) + (arr[k + w] * (1 - fx) + arr[k + w + 1] * fx) * fz;
}
/** Ground height (river carved in). Uses the grid when available. */
export function heightAt(x, z) { if (G) { const v = sample(G.h, x, z); if (v !== null) return v; } return terrainHeight(x, z); }
/** Road mask 0..1 (grid-sampled once the terrain exists). */
export function pathAt(x, z) { if (G) { const v = sample(G.pm, x, z); if (v !== null) return v; } return pathMask(x, z); }

/** > 0 where the ground is under water (depth in metres). */
export const waterDepth = (x, z) => (z > RIVER.z0 && z < RIVER.z1 ? waterLevel(z) - heightAt(x, z) : -1);

// ---------------------------------------------------------------------------------------------- bridge
export const BRIDGE = (() => {
  const z = 14.5, cx = riverX(z), half = riverHalf(z) + 3.6;
  return { z, cx, x0: cx - half, x1: cx + half, halfW: 1.55, top: 2.05 };
})();
const bankY = (x) => terrainHeight(x, BRIDGE.z) ;
/** Deck height along the bridge (ramps from each bank up to a slightly arched middle). */
export function deckY(x) {
  const t = (x - BRIDGE.x0) / (BRIDGE.x1 - BRIDGE.x0);
  const edge = Math.min(t, 1 - t) * (BRIDGE.x1 - BRIDGE.x0);
  const ends = Math.max(bankY(BRIDGE.x0), 0.4);
  return ends + (BRIDGE.top - ends) * smoothstep(0, 3.2, edge) + Math.sin(Math.PI * t) * 0.12;
}
export const onBridge = (x, z, m = 0) => x > BRIDGE.x0 - m && x < BRIDGE.x1 + m && Math.abs(z - BRIDGE.z) < BRIDGE.halfW + m;

/** Height a walking character stands on. */
export function groundHeight(x, z) {
  return onBridge(x, z) && Math.abs(z - BRIDGE.z) < BRIDGE.halfW + 0.1 ? Math.max(deckY(x), terrainHeight(x, z)) : terrainHeight(x, z);
}

// ---------------------------------------------------------------------------------------------- houses
// Front of a house is local +z => world front direction (sin rot, cos rot).
export const HOUSES = [
  { id: 'A', type: 'redTile', x: -15, z: -4, rot: Math.PI / 2 },
  { id: 'B', type: 'thatch', x: -14.5, z: 38, rot: Math.PI / 2 + 0.15 },
  { id: 'C', type: 'slateL', x: -14, z: -32, rot: Math.PI / 2 - 0.2 },
  { id: 'D', type: 'jetty', x: 7, z: -24, rot: -Math.PI / 2 },
  { id: 'E', type: 'barn', x: 13, z: 42, rot: -Math.PI / 2 + 0.12 },
];

// ---------------------------------------------------------------------------------------------- paths
export const PATHS = [
  { w: 1.0, pts: [[-12, 76], [-10, 58], [-5, 42], [2, 29], [10, 21], [20, 16], [24.5, 14.5]] },
  { w: 1.0, pts: [[41, 14.5], [47, 17], [57, 23], [68, 32]] },
  { w: 1.0, pts: [[6, 23], [2, 8], [-4, -6], [-6, -20], [-2, -34], [6, -46], [13, -56]] },
];

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
export function nearestPathPoint(px, pz) {
  let best = null, bd = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) {
    const [ax, az] = p.pts[i], [bx, bz] = p.pts[i + 1];
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
    const x = ax + dx * t, z = az + dz * t, d = Math.hypot(px - x, pz - z);
    if (d < bd) { bd = d; best = [x, z]; }
  }
  return best;
}

let _spurs = [];
/** Door-to-road spurs are added once the house doors are known (see VillageScene). */
export function setSpurs(list) { _spurs = list; }

/** Distance to the nearest road/spur centre line. */
export function pathDist(x, z) {
  let d = 1e9;
  for (const p of PATHS) for (let i = 0; i < p.pts.length - 1; i++) d = Math.min(d, segDist(x, z, p.pts[i][0], p.pts[i][1], p.pts[i + 1][0], p.pts[i + 1][1]) - (p.w - 1) * 1.2);
  for (const s of _spurs) d = Math.min(d, segDist(x, z, s[0], s[1], s[2], s[3]) + 0.5);
  return d;
}
/** 1 on the dirt road, 0 away from it (noisy edge so the road looks trodden, not painted). */
export function pathMask(x, z) {
  const d = pathDist(x, z) + (fbm(x * 0.25, z * 0.25, 2, 5) - 0.5) * 1.6;
  return 1 - smoothstep(1.35, 2.6, d);
}
