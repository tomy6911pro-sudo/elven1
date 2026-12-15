import * as THREE from 'three';
import { hash2 } from '../Noise.js';
import { MeshBuilder } from './MeshBuilder.js';
import { HOUSES, heightAt } from './VillageMap.js';

const C = {
  plaster: 0xefe0bd, plasterB: 0xe6d3a6, timber: 0x6a4328, timberD: 0x4a2d1a, stone: 0xa6a59d, stoneD: 0x86857e,
  door: 0x7b4d2c, wood: 0x8a5b36, teal: 0x2f8f86, brick: 0xb34a3a, glow: 0xffcf72, glowHot: 0xffe2a0,
  red: [0xd9503a, 0xf06f4c], slate: [0x55647e, 0x6f809a], thatch: [0xc79f48, 0xe3c46f], barn: [0xa8442f, 0xc4583d],
  underRed: 0x6a2f22, underSlate: 0x2f3848, underThatch: 0x8a6a2a,
  leaf: 0x3f9a3a, flowers: [0xff6f91, 0xffd447, 0xffffff, 0xb07cff, 0xff8a3c],
};
const _t = new THREE.Color(), _u = new THREE.Color();

const stoneFn = (sx, sy, sz, base = C.stone) => (lx, ly, lz, nx, ny, nz, out) =>
  out.set(base).multiplyScalar(0.8 + 0.34 * hash2(Math.floor((lx * sx + lz * sz) * 1.15), Math.floor(ly * sy * 3.2), 4));
const plankFn = (sx, sz, base) => (lx, ly, lz, nx, ny, nz, out) =>
  out.set(base).multiplyScalar(0.82 + 0.3 * hash2(Math.floor((lx * sx + lz * sz) / 0.42), 9, 2));

/** Two builders share one coordinate stack: b = solid (vertex coloured), g = emissive window glass. */
function frame(b, g) { return { push(...a) { b.push(...a); g.push(...a); }, pop() { b.pop(); g.pop(); } }; }

/** Gable roof with individually modelled tiles (ridge along local X; axis 'z' turns it 90 degrees). */
function roof(b, rng, { w, d, h, over = 0.55, tileW = 0.8, rowH = 0.62, cols: [c0, c1], under, thick = 0.13, ridge = 0x5a2f1c, axis = 'x' }) {
  if (axis === 'z') b.push(0, 0, 0, Math.PI / 2);
  const a = Math.atan2(h, d / 2), ca = Math.cos(a), sa = Math.sin(a), half = d / 2 + over;
  const L = half / ca, rows = Math.max(2, Math.ceil(L / rowH)), rl = L / rows;
  const ew = w + 0.9, nc = Math.ceil(ew / tileW), tw = ew / nc;
  for (const side of [1, -1]) {
    const rx = side > 0 ? a : Math.PI - a;
    for (let r = 0; r < rows; r++) {
      const s = (r + 0.5) * rl, zc = side * (half - s * ca), yc = -over * Math.tan(a) + s * sa;
      for (let c = 0; c < nc; c++) {
        const x = -ew / 2 + (c + 0.5) * tw + (r & 1 ? tw * 0.4 : 0);
        if (x > ew / 2 - tw * 0.2) continue;
        _t.set(c0).lerp(_u.set(c1), rng() * 0.9);
        b.box(x, yc, zc, tw * 0.93, thick, rl * 1.22, _t, [rx, 0, 0], 0);
      }
    }
    const s = L / 2;
    b.box(0, -over * Math.tan(a) + s * sa - 0.09 * ca, side * (half - s * ca - 0.09 * sa), ew + 0.05, 0.1, L + 0.1, under, [rx, 0, 0], 0);
  }
  b.box(0, h + 0.04, 0, ew + 0.1, 0.17, 0.34, ridge);
  if (axis === 'z') b.pop();
}

function gableEnds(b, { w, d, h, color, timber = true }) {
  const shape = new THREE.Shape(); shape.moveTo(-d / 2, 0); shape.lineTo(d / 2, 0); shape.lineTo(0, h); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false });
  for (const s of [1, -1]) {
    b.add(geo, color, [s * (w / 2 - (s > 0 ? 0.3 : -0.3)), 0, 0], [0, s * Math.PI / 2, 0], undefined, 0.03);
    if (!timber) continue;
    b.push(s * (w / 2 + 0.02), 0, 0, s * Math.PI / 2);
    b.box(0, h * 0.42, 0.02, 0.16, h * 0.84, 0.1, C.timber);
    b.box(-d * 0.22, h * 0.28, 0.02, 0.13, h * 0.62, 0.1, C.timber, [0, 0, 0.62]);
    b.box(d * 0.22, h * 0.28, 0.02, 0.13, h * 0.62, 0.1, C.timber, [0, 0, -0.62]);
    b.pop();
  }
  geo.dispose();
}

function win(f, b, g, rng, x, y, { w = 1.05, h = 1.2, shutter = C.teal, flowers = true } = {}) {
  b.box(x, y, 0.05, w + 0.26, h + 0.26, 0.12, 0xf1e6cf);
  g.box(x, y, 0.12, w, h, 0.05, C.glow, undefined, 0.04);
  b.box(x, y, 0.16, 0.07, h, 0.05, C.timberD); b.box(x, y, 0.16, w, 0.07, 0.05, C.timberD);
  for (const s of [-1, 1]) b.box(x + s * (w / 2 + 0.34), y, 0.1, 0.4, h + 0.1, 0.07, shutter, [0, s * -0.12, 0]);
  b.box(x, y - h / 2 - 0.17, 0.18, w + 0.5, 0.1, 0.34, C.timber);
  if (!flowers) return;
  b.box(x, y - h / 2 - 0.05, 0.36, w + 0.3, 0.26, 0.26, C.wood);
  b.box(x, y - h / 2 + 0.16, 0.36, w + 0.2, 0.16, 0.22, C.leaf);
  const n = Math.round(w * 4);
  for (let i = 0; i < n; i++) b.blob(x - w / 2 - 0.05 + (i + 0.5) * (w + 0.1) / n, y - h / 2 + 0.3 + rng() * 0.07, 0.36 + (rng() - 0.5) * 0.1, 0.095, 0, C.flowers[(rng() * 5) | 0], { jit: 0.25, seed: i });
}

function door(b, rng, x, { w = 1.3, h = 2.2, y0 = 0 } = {}) {
  b.box(x, y0 + h / 2, 0.05, w + 0.4, h + 0.25, 0.14, C.timberD);
  b.box(x, y0 + h / 2 - 0.05, 0.12, w, h - 0.1, 0.1, plankFn(w, 0.1, C.door));
  for (const dx of [-w * 0.33, 0, w * 0.33]) b.box(x + dx, y0 + h / 2 - 0.05, 0.19, 0.03, h - 0.14, 0.02, C.timberD);
  b.box(x + w * 0.32, y0 + h * 0.48, 0.2, 0.09, 0.09, 0.06, 0xd9b45a);
  b.box(x, y0 + h + 0.45, 0.45, w + 0.9, 0.12, 0.9, C.timber, [0.42, 0, 0]);
  b.box(x, y0 + 0.07, 0.62, w + 0.9, 0.16, 1.0, stoneFn(w + 0.9, 0.16, 1.0, C.stoneD));
}

function frameWalls(b, w, d, y0, H, { post = 2.0, braces = true } = {}) {
  const t = 0.3;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(sx * w / 2, y0 + H / 2, sz * d / 2, t, H + 0.05, t, C.timberD);
  for (const y of [y0 + 0.14, y0 + H - 0.14]) for (const s of [-1, 1]) {
    b.box(0, y, s * d / 2, w + 0.06, 0.26, 0.2, C.timber); b.box(s * w / 2, y, 0, 0.2, 0.26, d + 0.06, C.timber);
  }
  const n = Math.max(2, Math.round(w / post));
  for (let i = 1; i < n; i++) for (const s of [-1, 1]) b.box(-w / 2 + (w * i) / n, y0 + H / 2, s * (d / 2 + 0.01), 0.14, H, 0.12, C.timber);
  if (braces) for (const s of [-1, 1]) {
    b.box(s * w * 0.4, y0 + H * 0.5, -d / 2 - 0.02, 0.13, H * 0.7, 0.1, C.timber, [0, 0, s * 0.8]);
    b.box(-s * w * 0.36, y0 + H * 0.5, d / 2 + 0.02, 0.13, H * 0.72, 0.1, C.timber, [0, 0, s * 0.8]);
  }
}

function chimney(b, x, z, y, h) {
  b.box(x, y + h / 2, z, 1.0, h, 1.0, stoneFn(1, h, 1)); b.box(x, y + h + 0.1, z, 1.3, 0.24, 1.3, C.stoneD);
  b.box(x, y + h + 0.3, z, 0.7, 0.2, 0.7, 0x2a2420);
}

/** Each builder works in the house frame: centre at ground, front (door) toward +z. Returns footprint & door info. */
const TYPES = {
  redTile(b, g, rng, f) {
    const w = 9.6, d = 6.8, H = 3.3, y0 = 0.9;
    b.box(0, -0.3, 0, w + 0.7, 2.4, d + 0.7, stoneFn(w + 0.7, 2.4, d + 0.7));
    b.box(0, y0 + H / 2, 0, w, H, d, C.plaster, undefined, 0.02);
    frameWalls(b, w, d, y0, H, { post: 2.4 });
    // stone corner quoins on the lower storey front
    b.push(0, y0 + H, 0); roof(b, rng, { w, d, h: 2.9, cols: C.red, under: C.underRed }); gableEnds(b, { w, d, h: 2.9, color: C.plasterB }); b.pop();
    f.push(0, 0, d / 2); door(b, rng, 0.4, { y0 }); win(f, b, g, rng, -2.9, y0 + 1.85); win(f, b, g, rng, 3.3, y0 + 1.85); f.pop();
    f.push(0, 0, -d / 2, Math.PI); win(f, b, g, rng, -2.2, y0 + 1.85, { flowers: false }); win(f, b, g, rng, 2.4, y0 + 1.85, { flowers: false }); f.pop();
    f.push(w / 2, 0, 0, Math.PI / 2); win(f, b, g, rng, 0, y0 + 1.85); f.pop();
    f.push(-w / 2, 0, 0, -Math.PI / 2); win(f, b, g, rng, 0, y0 + 1.85, { flowers: false }); f.pop();
    chimney(b, w * 0.3, -d * 0.12, y0 + H + 1.0, 3.0);
    return { hx: w / 2 + 0.55, hz: d / 2 + 0.55, top: y0 + H + 3.0, door: [0.4, d / 2 + 1.6], flowers: [[-2.9, d / 2 + 0.9], [3.3, d / 2 + 0.9], [0.4, d / 2 + 1.5]] };
  },

  thatch(b, g, rng, f) {
    const w = 7.0, d = 5.6, H = 2.7, y0 = 0.6;
    b.box(0, -0.3, 0, w + 0.6, 1.8, d + 0.6, stoneFn(w + 0.6, 1.8, d + 0.6));
    b.box(0, y0 + H / 2, 0, w, H, d, C.plasterB, undefined, 0.02);
    frameWalls(b, w, d, y0, H, { post: 2.2 });
    b.push(0, y0 + H, 0);
    roof(b, rng, { w, d, h: 3.3, over: 0.7, tileW: 0.55, rowH: 0.5, cols: C.thatch, under: C.underThatch, thick: 0.2, ridge: 0x8a6a2a });
    gableEnds(b, { w, d, h: 3.3, color: C.plasterB }); b.pop();
    f.push(0, 0, d / 2); door(b, rng, -1.2, { y0, w: 1.15, h: 2.0 }); win(f, b, g, rng, 1.7, y0 + 1.5, { shutter: C.brick }); f.pop();
    f.push(w / 2, 0, 0, Math.PI / 2); win(f, b, g, rng, 0, y0 + 1.5, { shutter: C.brick }); f.pop();
    f.push(0, 0, -d / 2, Math.PI); win(f, b, g, rng, 0, y0 + 1.5, { flowers: false }); f.pop();
    chimney(b, -w * 0.3, -d * 0.1, y0 + H + 1.3, 2.7);
    return { hx: w / 2 + 0.5, hz: d / 2 + 0.5, top: y0 + H + 3.3, door: [-1.2, d / 2 + 1.5], flowers: [[1.7, d / 2 + 0.9], [-1.2, d / 2 + 1.4]] };
  },

  slateL(b, g, rng, f) {
    const w = 8.6, d = 6.0, H = 3.1, y0 = 0.8;
    b.box(0, -0.3, 0, w + 0.6, 2.2, d + 0.6, stoneFn(w + 0.6, 2.2, d + 0.6));
    b.box(0, y0 + H / 2, 0, w, H, d, stoneFn(w, H, d, 0xb4b0a2), undefined, 0.02);
    b.box(0, y0 + H * 0.62, 0, w + 0.04, H * 0.76, d + 0.04, C.plaster);
    frameWalls(b, w, d, y0, H, { post: 2.6 });
    b.push(0, y0 + H, 0); roof(b, rng, { w, d, h: 2.6, cols: C.slate, under: C.underSlate, ridge: 0x2a3140 }); gableEnds(b, { w, d, h: 2.6, color: C.plaster }); b.pop();
    // wing (ridge along Z), toward the front on the right
    const wx = 2.3, wz = d / 2 + 1.9, ww = 5.4, wd = 6.0, wH = 3.0;
    f.push(wx, 0, wz);
    b.box(0, -0.3, 0, ww + 0.6, 2.2, wd + 0.6, stoneFn(ww + 0.6, 2.2, wd + 0.6));
    b.box(0, y0 + wH / 2, 0, ww, wH, wd, C.plaster, undefined, 0.02);
    frameWalls(b, ww, wd, y0, wH, { post: 2.2, braces: false });
    b.push(0, y0 + wH, 0); roof(b, rng, { w: wd, d: ww, h: 2.5, cols: C.slate, under: C.underSlate, ridge: 0x2a3140, axis: 'z' });
    b.push(0, 0, 0, Math.PI / 2); gableEnds(b, { w: wd, d: ww, h: 2.5, color: C.plasterB }); b.pop(); b.pop();
    f.push(0, 0, wd / 2); win(f, b, g, rng, 0, y0 + 1.9, { w: 1.3, h: 1.4, shutter: C.brick }); f.pop();
    f.push(-ww / 2, 0, 0, -Math.PI / 2); win(f, b, g, rng, 0, y0 + 1.7); f.pop();
    f.pop();
    f.push(0, 0, d / 2); door(b, rng, -2.2, { y0 }); win(f, b, g, rng, -0.1, y0 + 1.8, { shutter: C.brick }); f.pop();
    f.push(0, 0, -d / 2, Math.PI); win(f, b, g, rng, 0, y0 + 1.8, { flowers: false }); win(f, b, g, rng, 2.8, y0 + 1.8, { flowers: false }); f.pop();
    chimney(b, -w * 0.32, -d * 0.1, y0 + H + 1.0, 2.6);
    return { hx: w / 2 + 0.5, hz: d / 2 + 0.5, top: y0 + H + 2.6, extra: [{ x: wx, z: wz, hx: ww / 2 + 0.5, hz: wd / 2 + 0.5, top: y0 + wH + 2.5 }],
      door: [-2.2, d / 2 + 1.6], flowers: [[-0.1, d / 2 + 0.9], [wx + 0, wz + wd / 2 + 0.9]] };
  },

  jetty(b, g, rng, f) {
    const w = 7.2, d = 5.4, H1 = 2.7, H2 = 2.6, y0 = 0.7, ov = 0.55;
    b.box(0, -0.3, 0, w + 0.6, 2.0, d + 0.6, stoneFn(w + 0.6, 2.0, d + 0.6));
    b.box(0, y0 + H1 / 2, 0, w, H1, d, C.plaster, undefined, 0.02);
    frameWalls(b, w, d, y0, H1, { post: 2.4, braces: false });
    const y1 = y0 + H1, w2 = w + 0.3, d2 = d + 2 * ov;
    b.box(0, y1 + 0.1, 0, w2 + 0.2, 0.3, d2 + 0.1, C.timberD);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.box(-w * 0.42 + (w * 0.84 * i) / 5, y1 - 0.12, s * (d / 2 + ov * 0.5), 0.2, 0.22, ov + 0.15, C.timber);
    b.box(0, y1 + 0.25 + H2 / 2, 0, w2, H2, d2, C.plasterB, undefined, 0.02);
    frameWalls(b, w2, d2, y1 + 0.25, H2, { post: 2.2 });
    b.push(0, y1 + 0.25 + H2, 0); roof(b, rng, { w: w2, d: d2, h: 3.4, cols: C.red, under: C.underRed }); gableEnds(b, { w: w2, d: d2, h: 3.4, color: C.plaster }); b.pop();
    f.push(0, 0, d / 2); door(b, rng, -1.6, { y0 }); win(f, b, g, rng, 1.6, y0 + 1.5, { shutter: C.brick }); f.pop();
    f.push(0, 0, d2 / 2); win(f, b, g, rng, -1.9, y1 + 1.75, { shutter: C.brick }); win(f, b, g, rng, 1.9, y1 + 1.75, { shutter: C.brick });
    b.box(0.0, y1 + 3.5, 0.5, 0.1, 0.1, 0.9, C.timberD); b.box(0, y1 + 2.9, 0.9, 1.0, 0.7, 0.07, 0xc78a3c); f.pop(); // hanging sign
    f.push(w2 / 2, 0, 0, Math.PI / 2); win(f, b, g, rng, 0, y1 + 1.75); f.pop();
    f.push(0, 0, -d2 / 2, Math.PI); win(f, b, g, rng, 0, y1 + 1.75, { flowers: false }); f.pop();
    chimney(b, -w * 0.3, -d * 0.1, y1 + H2 + 1.2, 3.2);
    return { hx: w / 2 + 0.5, hz: d2 / 2 + 0.2, top: y1 + H2 + 3.4, door: [-1.6, d / 2 + 1.6], flowers: [[1.6, d / 2 + 0.9], [-1.6, d / 2 + 1.5]] };
  },

  barn(b, g, rng, f) {
    const w = 11, d = 7.5, H = 3.6, y0 = 0.5, wood = C.wood;
    b.box(0, -0.4, 0, w + 0.5, 1.8, d + 0.5, stoneFn(w + 0.5, 1.8, d + 0.5, C.stoneD));
    b.box(0, y0 + H / 2, 0, w, H, d, (lx, ly, lz, nx, ny, nz, out) => plankFn(Math.abs(nx) > 0.5 ? d : w, 1, wood)(Math.abs(nx) > 0.5 ? lz : lx, ly, 0, nx, ny, nz, out), undefined, 0.02);
    frameWalls(b, w, d, y0, H, { post: 2.8, braces: false });
    b.push(0, y0 + H, 0); roof(b, rng, { w, d, h: 3.1, over: 0.6, tileW: 0.9, rowH: 0.7, cols: C.barn, under: 0x5a2a1e }); gableEnds(b, { w, d, h: 3.1, color: wood, timber: false }); b.pop();
    f.push(0, 0, d / 2);
    b.box(0, y0 + 1.55, 0.06, 3.4, 3.1, 0.14, C.timberD);
    for (const s of [-1, 1]) { b.box(s * 0.82, y0 + 1.5, 0.14, 1.55, 2.95, 0.1, plankFn(1.55, 0.1, 0x9a6a3c)); b.box(s * 0.82, y0 + 1.5, 0.22, 1.55, 0.14, 0.05, C.timberD, [0, 0, s * 0.95]); }
    b.box(-3.9, y0 + 2.1, 0.07, 1.4, 1.2, 0.1, C.timberD); g.box(-3.9, y0 + 2.1, 0.14, 1.1, 0.9, 0.04, C.glow);
    b.box(0, y0 + H + 0.9, 0.07, 1.4, 1.2, 0.1, C.timberD); b.blob(0, y0 + H + 0.8, 0.0, 0.62, 1, 0xe0c25a, { jit: 0.25, scl: [1.1, 0.9, 0.7], seed: 3 });
    f.pop();
    f.push(w / 2, 0, 0, Math.PI / 2); b.box(0, y0 + 2.3, 0.07, 1.3, 1.2, 0.1, C.timberD); g.box(0, y0 + 2.3, 0.14, 1.0, 0.9, 0.04, C.glow); f.pop();
    // lean-to shed on the left side
    b.push(-w / 2 - 1.8, 0, 0);
    for (const sz of [-1, 1]) for (const sx of [0, 1]) b.box(sx * 3.4 - 0.1 + (sx ? -0.1 : 0), y0 + 1.35, sz * 3.1, 0.3, 2.7, 0.3, C.timberD);
    b.box(0.7, y0 + 3.0, 0, 4.2, 0.2, 7.0, 0x6a2a1e, [0, 0, -0.17]);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) { _t.set(C.barn[0]).lerp(_u.set(C.barn[1]), rng()); b.box(0.7 + 0.1 - 1.7 + r * 0.82, y0 + 3.2 - r * 0.14 + 0.1, -3.1 + c * 0.88, 0.8, 0.1, 0.84, _t, [0, 0, -0.17], 0); }
    b.blob(-0.2, y0 + 0.9, 0, 1.1, 1, 0xdcc055, { jit: 0.25, scl: [1.4, 0.8, 2.0], seed: 5 });
    b.pop();
    chimney(b, w * 0.32, -d * 0.1, y0 + H + 0.9, 2.2);
    return { hx: w / 2 + 0.4, hz: d / 2 + 0.4, top: y0 + H + 3.1, extra: [{ x: -w / 2 - 1.8, z: 0, hx: 2.4, hz: 3.6, top: 3.4, local: true }], door: [0, d / 2 + 1.6], flowers: [[3.6, d / 2 + 1.0]] };
  },
};

export function buildHouses(rng) {
  const b = new MeshBuilder(rng, 0.045), g = new MeshBuilder(rng, 0.0), f = frame(b, g);
  const out = { colliders: [], doors: [], flowerSpots: [] };
  for (const h of HOUSES) {
    const gy = heightAt(h.x, h.z) - 0.05;
    f.push(h.x, gy, h.z, h.rot);
    const r = TYPES[h.type](b, g, rng, f);
    f.pop();
    const cs = Math.cos(h.rot), sn = Math.sin(h.rot);
    const toWorld = (lx, lz) => [h.x + lx * cs + lz * sn, h.z - lx * sn + lz * cs];
    out.colliders.push({ type: 'box', x: h.x, z: h.z, hx: r.hx, hz: r.hz, rot: h.rot, top: gy + r.top, base: gy - 1 });
    for (const e of r.extra ?? []) {
      const [ex, ez] = toWorld(e.x, e.z);
      out.colliders.push({ type: 'box', x: ex, z: ez, hx: e.hx, hz: e.hz, rot: h.rot, top: gy + e.top, base: gy - 1 });
    }
    const [dx, dz] = toWorld(...r.door);
    out.doors.push({ id: h.id, x: dx, z: dz, fx: Math.sin(h.rot), fz: Math.cos(h.rot) });
    for (const p of r.flowers) out.flowerSpots.push(toWorld(...p));
    h.ground = gy;
  }
  const solid = b.toGeometry(), glow = g.toGeometry();
  return { ...out, solid, glow };
}
