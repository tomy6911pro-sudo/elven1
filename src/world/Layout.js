import { pathMask } from './Terrain.js';

// Footprints of the test structures; scatter code uses isBlocked() so vegetation never grows through walls.
export const LAYOUT = {
  cottageA: { x: -14, z: -7, rot: 0.55, r: 7 },
  cottageB: { x: 12, z: -13, rot: -0.45, r: 8 },
  tower: { x: 25, z: 7, r: 5 },
  arch: { x: -22, z: 13, rot: 0.9, r: 9 },
  shrine: { x: 3, z: 13, r: 8 },
};

export function isBlocked(x, z, margin = 0) {
  for (const k in LAYOUT) {
    const b = LAYOUT[k];
    if (Math.hypot(x - b.x, z - b.z) < b.r + margin) return true;
  }
  return pathMask(x, z) > 0.2;
}
