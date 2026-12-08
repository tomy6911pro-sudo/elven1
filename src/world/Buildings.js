import * as THREE from 'three';
import { mergeGeometries, placed } from './GeometryUtils.js';

// Unit primitives, scaled per use. They are cloned by placed(), so these are never uploaded or leaked.
const BOX = new THREE.BoxGeometry(1, 1, 1);
const cylCache = new Map(), coneCache = new Map();
const CYL = (n) => { if (!cylCache.has(n)) cylCache.set(n, new THREE.CylinderGeometry(1, 1, 1, n)); return cylCache.get(n); };
const CONE = (n) => { if (!coneCache.has(n)) coneCache.set(n, new THREE.ConeGeometry(1, 1, n)); return coneCache.get(n); };

// Collects parts per material and merges them: a whole building costs a handful of draw calls.
class Batch {
  constructor() { this.parts = new Map(); }
  _push(key, g) { if (!this.parts.has(key)) this.parts.set(key, []); this.parts.get(key).push(g); }
  box(key, [w, h, d], pos, rot = [0, 0, 0]) { this._push(key, placed(BOX, pos, rot, [w, h, d])); }
  cyl(key, r, h, pos, seg = 10) { this._push(key, placed(CYL(seg), pos, [0, 0, 0], [r, h, r])); }
  cone(key, r, h, pos, seg = 10) { this._push(key, placed(CONE(seg), pos, [0, 0, 0], [r, h, r])); }
  owned(key, geo, pos, rot = [0, 0, 0]) { this._push(key, placed(geo, pos, rot)); geo.dispose(); }
  build(M) {
    const group = new THREE.Group();
    for (const [key, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), M[key]);
      list.forEach((g) => g.dispose());
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

/** Gable prism whose ridge runs along X. span = width across the eaves, length = along the ridge. */
function gableGeometry(span, height, length) {
  const shape = new THREE.Shape();
  shape.moveTo(-span / 2, 0); shape.lineTo(span / 2, 0); shape.lineTo(0, height); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false });
  g.translate(0, 0, -length / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

export function createCottage(M, { w = 7, d = 5.5, h = 3.2, roofKey = 'roofTerracotta', chimney = true } = {}) {
  const b = new Batch(), y0 = 0.9;
  b.box('stoneDark', [w + 0.5, 1.4, d + 0.5], [0, 0.2, 0]);
  b.box('plaster', [w, h, d], [0, y0 + h / 2, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box('wood', [0.35, h, 0.35], [sx * w / 2, y0 + h / 2, sz * d / 2]);
  for (const y of [y0 + 0.12, y0 + h * 0.55, y0 + h - 0.12]) {
    for (const s of [-1, 1]) {
      b.box('wood', [w + 0.1, 0.25, 0.3], [0, y, s * d / 2]);
      b.box('wood', [0.3, 0.25, d + 0.1], [s * w / 2, y, 0]);
    }
  }
  for (const s of [-1, 1]) { // diagonal braces on the front and back
    b.box('wood', [0.18, h * 0.58, 0.2], [s * w * 0.36, y0 + h * 0.3, d / 2 + 0.02], [0, 0, s * 0.7]);
    b.box('wood', [0.18, h * 0.58, 0.2], [s * w * 0.36, y0 + h * 0.3, -d / 2 - 0.02], [0, 0, -s * 0.7]);
  }
  b.box('woodDark', [1.3, 2.2, 0.25], [w * 0.15, y0 + 1.1, d / 2 + 0.05]); // door
  b.box('stoneDark', [1.9, 0.25, 0.9], [w * 0.15, y0 + 0.02, d / 2 + 0.45]); // step
  const win = (x, z, ry) => {
    b.box('wood', [1.15, 1.15, 0.12], [x, y0 + h * 0.62, z], [0, ry, 0]);
    b.box('glow', [0.85, 0.85, 0.16], [x, y0 + h * 0.62, z], [0, ry, 0]);
  };
  win(-w * 0.27, d / 2 + 0.03, 0); win(-w * 0.2, -d / 2 - 0.03, 0);
  win(w / 2 + 0.03, 0, Math.PI / 2); win(-w / 2 - 0.03, 0, Math.PI / 2);

  const roofY = y0 + h;
  b.owned(roofKey, gableGeometry(d + 1.5, 2.5, w + 1.5), [0, roofY, 0]);
  b.box('woodDark', [w + 1.6, 0.2, 0.35], [0, roofY + 2.5, 0]); // ridge cap
  if (chimney) {
    b.box('stone', [0.95, 3.4, 0.95], [w * 0.3, roofY + 1.3, -d * 0.12]);
    b.box('stoneDark', [1.2, 0.25, 1.2], [w * 0.3, roofY + 3.1, -d * 0.12]);
  }
  const g = b.build(M); g.name = 'Cottage';
  return g;
}

export function createTower(M, { r = 2.8, height = 11 } = {}) {
  const b = new Batch(), base = 0.8;
  b.cyl('stoneDark', r + 0.6, 1.8, [0, 0.3, 0], 10);
  b.cyl('stone', r, height, [0, base + height / 2, 0], 10);
  for (const y of [base + height * 0.33, base + height * 0.66]) b.cyl('wood', r + 0.12, 0.35, [0, y, 0], 10);
  b.cyl('stoneDark', r + 0.9, 0.5, [0, base + height + 0.25, 0], 10); // walkway
  const topY = base + height + 0.5;
  for (let i = 0; i < 9; i++) { // crenellations
    const a = (i / 9) * Math.PI * 2;
    b.box('stone', [1.05, 0.95, 0.5], [Math.cos(a) * (r + 0.7), topY + 0.47, Math.sin(a) * (r + 0.7)], [0, Math.PI / 2 - a, 0]);
  }
  b.cyl('stone', r * 0.78, 3, [0, topY + 1.5, 0], 10);
  b.cone('roofSlate', r * 0.78 + 0.8, 4.4, [0, topY + 3 + 2.2, 0], 10);
  for (const [k, ay] of [[0.2, 0.5], [0.45, 2.4], [0.7, 4.0]]) {
    const y = base + height * k, a = ay;
    b.box('glow', [0.5, 0.95, 0.16], [Math.cos(a) * (r + 0.02), y, Math.sin(a) * (r + 0.02)], [0, Math.PI / 2 - a, 0]);
  }
  b.box('wood', [0.09, 3.2, 0.09], [0, topY + 3 + 4.4 + 1.2, 0]); // flag pole
  b.box('flag', [1.5, 0.85, 0.04], [0.8, topY + 3 + 4.4 + 2.2, 0]);
  const g = b.build(M); g.name = 'Watchtower';
  return g;
}

export function createArchway(M) {
  const b = new Batch();
  for (const s of [-1, 1]) b.box('stone', [1.9, 6.6, 1.9], [s * 3, 2.8, 0]);
  b.owned('stone', new THREE.TorusGeometry(3, 0.95, 8, 16, Math.PI), [0, 6.1, 0]);
  b.box('stoneDark', [1.3, 1.4, 2.0], [0, 9.2, 0]); // keystone
  for (const s of [-1, 1]) {
    b.box('stoneDark', [8, 4, 1.5], [s * 7.9, 1.5, 0]);
    for (let i = 0; i < 4; i++) b.box('stoneDark', [1.2, 0.9, 1.5], [s * (4.4 + i * 2.2), 4.45, 0]);
  }
  const g = b.build(M); g.name = 'StoneArch';
  return g;
}
