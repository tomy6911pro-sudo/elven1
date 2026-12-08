import * as THREE from 'three';
import { hash2, smoothstep } from './Noise.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _c1 = new THREE.Color(), _c2 = new THREE.Color();

/** Returns a transformed clone: pos [x,y,z], rot [rx,ry,rz] radians, scl [sx,sy,sz]. */
export function placed(geo, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const g = geo.clone();
  _m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(scl[0], scl[1], scl[2]));
  g.applyMatrix4(_m);
  return g;
}

/** Merges geometries into one non-indexed geometry (position, normal and, if all have it, color). */
export function mergeGeometries(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const count = parts.reduce((n, g) => n + g.attributes.position.count, 0);
  const hasColor = parts.every((g) => g.attributes.color);
  const pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), col = hasColor ? new Float32Array(count * 3) : null;
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (hasColor) col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (hasColor) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/** Hand-made look: offsets vertices by a hash of their position so shared/duplicated vertices move together. */
export function jitter(geo, amount, seed = 0) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const qx = Math.round(x * 1000), qy = Math.round(y * 1000), qz = Math.round(z * 1000);
    p.setXYZ(i,
      x + (hash2(qx, qy, seed) - 0.5) * 2 * amount,
      y + (hash2(qy, qz, seed + 1) - 0.5) * 2 * amount,
      z + (hash2(qz, qx, seed + 2) - 0.5) * 2 * amount);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** Adds a vertex-color gradient from lowHex (at y0) to highHex (at y1). */
export function gradientByHeight(geo, lowHex, highHex, y0, y1) {
  const p = geo.attributes.position;
  const arr = new Float32Array(p.count * 3);
  _c1.set(lowHex); _c2.set(highHex);
  for (let i = 0; i < p.count; i++) {
    _c1.set(lowHex).lerp(_c2, smoothstep(y0, y1, p.getY(i)));
    arr[i * 3] = _c1.r; arr[i * 3 + 1] = _c1.g; arr[i * 3 + 2] = _c1.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
