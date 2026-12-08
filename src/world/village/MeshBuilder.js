import * as THREE from 'three';
import { jitter } from '../GeometryUtils.js';

const AXIS_Y = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _n = new THREE.Matrix3();
const _v = new THREE.Vector3(), _nv = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
const _c = new THREE.Color(), _c2 = new THREE.Color();

/**
 * Accumulates many small primitives (boxes, cylinders, faceted blobs...) into ONE vertex-coloured, flat-shaded
 * BufferGeometry. A whole house / the entire prop set therefore costs a single draw call.
 * push()/pop() nest local coordinate frames (house -> wing -> window ...).
 * `color` may be a hex number, a THREE.Color or fn(lx, ly, lz, nx, ny, nz, out) for gradients.
 */
export class MeshBuilder {
  constructor(rng = Math.random, tint = 0.05) {
    this.pos = []; this.nor = []; this.col = [];
    this.base = new THREE.Matrix4(); this.stack = [];
    this.rng = rng; this.tint = tint;
  }

  push(x = 0, y = 0, z = 0, ry = 0) {
    this.stack.push(this.base.clone());
    _l.compose(_v.set(x, y, z), _q.setFromAxisAngle(AXIS_Y, ry), ONE);
    this.base.multiply(_l);
    return this;
  }
  pop() { this.base.copy(this.stack.pop()); return this; }

  /** Adds any geometry (indexed or not) transformed by pos/rot/scale and painted with `color`. */
  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], tint = this.tint, smooth = false) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (!smooth) { if (g === geo) g = geo.clone(); g.computeVertexNormals(); } // flat faces
    _l.compose(_v.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(scl[0], scl[1], scl[2]));
    _m.multiplyMatrices(this.base, _l); _n.getNormalMatrix(_m);
    const p = g.attributes.position, n = g.attributes.normal;
    const k = tint ? 1 + (this.rng() - 0.5) * 2 * tint : 1;
    const fn = typeof color === 'function';
    if (!fn) _c.set(color).multiplyScalar(k);
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i), ly = p.getY(i), lz = p.getZ(i);
      _v.set(lx, ly, lz).applyMatrix4(_m);
      this.pos.push(_v.x, _v.y, _v.z);
      _nv.set(n.getX(i), n.getY(i), n.getZ(i)).applyMatrix3(_n).normalize();
      this.nor.push(_nv.x, _nv.y, _nv.z);
      if (fn) { color(lx, ly, lz, _nv.x, _nv.y, _nv.z, _c); _c.multiplyScalar(k); }
      this.col.push(_c.r, _c.g, _c.b);
    }
    if (g !== geo) g.dispose();
    return this;
  }

  box(x, y, z, w, h, d, color, rot, tint) { return this.add(BOX, color, [x, y, z], rot, [w, h, d], tint); }
  cyl(x, y, z, rTop, rBot, h, seg, color, rot, tint) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, 1);
    this.add(g, color, [x, y, z], rot, undefined, tint); g.dispose(); return this;
  }
  cone(x, y, z, r, h, seg, color, rot, tint) {
    const g = new THREE.ConeGeometry(r, h, seg, 1);
    this.add(g, color, [x, y, z], rot, undefined, tint); g.dispose(); return this;
  }
  /** Faceted blob: jittered icosahedron, optionally squashed (scl) - foliage, boulders, hay. */
  blob(x, y, z, r, detail, color, { jit = 0.15, seed = 0, scl = [1, 1, 1], rot, tint } = {}) {
    const g = jitter(new THREE.IcosahedronGeometry(r, detail), jit * r, seed);
    this.add(g, color, [x, y, z], rot, scl, tint); g.dispose(); return this;
  }

  toGeometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  get empty() { return this.pos.length === 0; }
}

const BOX = new THREE.BoxGeometry(1, 1, 1);

/** Linear blend of two hex colours into `out` (gradient helper for MeshBuilder colour callbacks). */
export function lerpHex(a, b, t, out) { return out.set(a).lerp(_c2.set(b), Math.min(1, Math.max(0, t))); }
