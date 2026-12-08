import * as THREE from 'three';

// Extracted from the user-approved character in the supplied standalone Elven HTML.
// The original low-poly design and proportions are intentionally preserved.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const U = { clamp };
const h3 = (x, y, z) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const boxG = new THREE.BoxGeometry(1, 1, 1);
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler();
const _V = new THREE.Vector3(), _S = new THREE.Vector3(), _C = new THREE.Color();
class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, o = {}) {
    const { x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1,color='#ffffff',jit=0.05,seed=0 } = o;
    _E.set(rx, ry, rz, 'YXZ'); _Q.setFromEuler(_E);
    _M.compose(_V.set(x,y,z), _Q, _S.set(sx,sy,sz));
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(_M); g.computeVertexNormals();
    const P=g.attributes.position.array, N=g.attributes.normal.array, fn=typeof color==='function';
    for(let i=0;i<P.length;i+=9){
      const r=(h3(P[i]*3.1+seed,P[i+1]*2.7,P[i+2]*3.3)-0.5)*2*jit;
      for(let k=0;k<3;k++){
        const j=i+k*3; this.p.push(P[j],P[j+1],P[j+2]); this.n.push(N[j],N[j+1],N[j+2]);
        if(fn) _C.copy(color(P[j],P[j+1],P[j+2])); else _C.set(color);
        if(r) _C.offsetHSL(0,0,r); this.c.push(_C.r,_C.g,_C.b);
      }
    }
    g.dispose(); return this;
  }
  box(w,h,d,x,y,z,color,o={}) { return this.add(boxG,Object.assign({sx:w,sy:h,sz:d,x,y,z,color},o)); }
  geometry(){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3)); g.computeBoundingSphere(); return g; }
  mesh(mat,o={}) { const g=this.geometry(); if(o.pivot) g.translate(-o.pivot[0],-o.pivot[1],-o.pivot[2]); const m=new THREE.Mesh(g,mat); m.castShadow=o.shadow!==false; m.receiveShadow=o.receive!==false; if(o.pivot) m.position.set(...o.pivot); return m; }
}
const disp=(geo,amt,seed=0)=>{ const g=geo.clone(),a=g.attributes.position; for(let i=0;i<a.count;i++){ const x=a.getX(i),y=a.getY(i),z=a.getZ(i),r=(h3(Math.round(x*40)+seed,Math.round(y*40),Math.round(z*40))-0.5)*2*amt,l=Math.hypot(x,y,z)||1; a.setXYZ(i,x+x/l*r,y+y/l*r,z+z/l*r); } return g; };
const lit=()=>new THREE.MeshLambertMaterial({vertexColors:true});
const tc = new THREE.Color();

const createApprovedHero = (() => {
  const SKIN = '#f0c8a0', TUNIC = '#2f8a80', TRIM = '#8fd0c2', CLOAK = '#2c4a7c', PANTS = '#5a4630', BOOT = '#3b2a1c', HAIR = '#5a3a22', SCARF = '#d65a3f';
  function create() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const mat = lit(true), matD = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const part = (m, pivot, mt = mat) => { const o = m.mesh(mt, { pivot }); return o; };
    // پاها
    const leg = sx => { const m = new Mesher(); m.add(new THREE.CylinderGeometry(0.1, 0.085, 0.5, 6), { x: sx * 0.13, y: 0.56, color: PANTS }); m.add(new THREE.CylinderGeometry(0.1, 0.11, 0.3, 6), { x: sx * 0.13, y: 0.16, color: BOOT });
      m.box(0.17, 0.12, 0.27, sx * 0.13, 0.07, 0.07, BOOT); m.add(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 6), { x: sx * 0.13, y: 0.3, color: '#6b4a2b' }); return part(m, [sx * 0.13, 0.8, 0]); };
    const legL = leg(-1), legR = leg(1); body.add(legL, legR);
    // تنه
    const t = new Mesher(); t.add(new THREE.CylinderGeometry(0.105, 0.12, 0.22, 7), { y: 1.52, color: SKIN, jit: 0.01 }); t.add(new THREE.CylinderGeometry(0.25, 0.3, 0.62, 7), { y: 1.1, color: (X, Y) => tc.set(TUNIC).lerp(new THREE.Color('#3aa598'), U.clamp((Y - 0.8) / 0.6, 0, 1) * 0.5) });
    t.add(new THREE.CylinderGeometry(0.3, 0.4, 0.26, 7), { y: 0.72, color: TUNIC }); t.add(new THREE.CylinderGeometry(0.4, 0.405, 0.05, 7), { y: 0.6, color: TRIM, jit: 0.02 });
    t.add(new THREE.CylinderGeometry(0.31, 0.31, 0.08, 7), { y: 0.86, color: '#6b4a2b' }); t.box(0.1, 0.09, 0.04, 0, 0.86, 0.31, '#e0b85a', { jit: 0.02 });
    t.add(new THREE.TorusGeometry(0.2, 0.06, 5, 9), { y: 1.43, rx: Math.PI / 2, color: SCARF }); t.box(0.2, 0.2, 0.11, 0.34, 0.8, 0.04, '#7a5230'); t.box(0.05, 0.62, 0.02, 0.1, 1.1, 0.27, '#5a3d22', { rz: -0.5 });
    const torso = part(t, [0, 0.8, 0]); body.add(torso);
    // دم روسری
    const sc = new Mesher(); sc.box(0.11, 0.5, 0.04, 0, 1.17, 0, SCARF, { jit: 0.04 }); const tail = part(sc, [-0.1, 1.42, -0.22]); tail.rotation.x = 0.3; body.add(tail);
    // شنل
    const c = new Mesher(); c.add(new THREE.CylinderGeometry(0.3, 0.5, 1.0, 9, 1, true, Math.PI * 0.55, Math.PI * 0.9), { y: 0.92, color: (X, Y) => tc.set(CLOAK).lerp(new THREE.Color('#5d83c0'), U.clamp((-Y - 0.2) / 0.9, 0, 1) * 0.45), jit: 0.05 });
    c.add(disp(new THREE.IcosahedronGeometry(0.2, 0), 0.03), { y: 1.37, z: -0.04, sy: 0.7, color: CLOAK }); const cloak = part(c, [0, 1.42, -0.1], matD); cloak.rotation.x = 0.12; body.add(cloak);
    // بازوها
    const arm = sx => { const m = new Mesher(); m.add(new THREE.CylinderGeometry(0.075, 0.062, 0.44, 6), { x: sx * 0.33, y: 1.13, color: TUNIC }); m.add(new THREE.CylinderGeometry(0.066, 0.066, 0.05, 6), { x: sx * 0.33, y: 0.93, color: TRIM }); m.add(new THREE.IcosahedronGeometry(0.07, 0), { x: sx * 0.33, y: 0.86, color: SKIN, jit: 0.02 }); return part(m, [sx * 0.33, 1.34, 0]); };
    const armL = arm(-1), armR = arm(1); armL.rotation.z = -0.07; armR.rotation.z = 0.07; body.add(armL, armR);
    // سر
    const h = new Mesher(); h.add(disp(new THREE.IcosahedronGeometry(0.25, 1), 0.012, 3), { y: 1.78, sy: 1.06, sz: 0.97, color: SKIN, jit: 0.025 });
    h.add(new THREE.SphereGeometry(0.285, 9, 6, 0, Math.PI * 2, 0, Math.PI * 0.56), { y: 1.8, z: -0.03, color: HAIR, jit: 0.08 });
    for (let i = -2; i <= 2; i++) h.add(new THREE.ConeGeometry(0.06, 0.2, 4), { x: i * 0.09, y: 1.95, z: 0.2, rx: 1.9, rz: i * 0.15, color: HAIR, jit: 0.07 });
    h.add(new THREE.ConeGeometry(0.09, 0.3, 4), { x: -0.06, y: 1.7, z: -0.3, rx: -2.1, color: HAIR, jit: 0.06 }); h.add(new THREE.ConeGeometry(0.08, 0.26, 4), { x: 0.09, y: 1.72, z: -0.28, rx: -2.0, color: HAIR, jit: 0.06 });
    // چشم‌ها
    h.box(0.075, 0.085, 0.025, -0.095, 1.77, 0.24, '#ffffff', { jit: 0 });
    h.box(0.075, 0.085, 0.025, 0.095, 1.77, 0.24, '#ffffff', { jit: 0 });

    h.box(0.035, 0.055, 0.018, -0.095, 1.77, 0.26, '#30221c', { jit: 0 });
    h.box(0.035, 0.055, 0.018, 0.095, 1.77, 0.26, '#30221c', { jit: 0 });

    // بینی و دهان
    h.box(0.045, 0.045, 0.045, 0, 1.72, 0.265, '#d9a47e', { jit: 0 });
    h.box(0.075, 0.018, 0.02, 0, 1.665, 0.25, '#75443b', { jit: 0 }); h.box(0.09, 0.02, 0.03, -0.095, 1.86, 0.235, '#4a2f1a', { jit: 0, rz: 0.12 }); h.box(0.09, 0.02, 0.03, 0.095, 1.86, 0.235, '#4a2f1a', { jit: 0, rz: -0.12 });
    h.box(0.045, 0.06, 0.05, 0, 1.73, 0.25, '#e0b088', { jit: 0 }); h.add(new THREE.IcosahedronGeometry(0.045, 0), { x: -0.25, y: 1.76, color: SKIN }); h.add(new THREE.IcosahedronGeometry(0.045, 0), { x: 0.25, y: 1.76, color: SKIN });
    const head = part(h, [0, 1.55, 0]); body.add(head);
    return { group: g, body, torso, legL, legR, armL, armR, cloak, tail, head, phase: 0, t: 0,
      update(dt, mag) { this.t += dt; const run = U.clamp(mag, 0, 1); this.phase += dt * (5 + run * 5) * (run > 0.05 ? 1 : 0); const s = Math.sin(this.phase), k = run;
        legL.rotation.x = s * 0.85 * k; legR.rotation.x = -s * 0.85 * k; armL.rotation.x = -s * 0.7 * k + Math.sin(this.t * 1.7) * 0.02; armR.rotation.x = s * 0.7 * k + Math.sin(this.t * 1.7 + 1) * 0.02;
        body.position.y = Math.abs(s) * 0.07 * k + Math.sin(this.t * 2) * 0.008 * (1 - k); torso.rotation.x = 0.1 * k; head.rotation.x = -0.05 * k; head.rotation.y = Math.sin(this.t * 0.7) * 0.12 * (1 - k);
        cloak.rotation.x = 0.1 + 0.5 * k + Math.sin(this.phase * 2) * 0.08 * k + Math.sin(this.t * 1.5) * 0.02; tail.rotation.x = 0.3 + 0.6 * k + Math.sin(this.phase * 2 + 1) * 0.15 * k; tail.rotation.z = Math.sin(this.t * 3 + this.phase) * 0.12; } };
  }
  return { create };
})()
export class Aren {
  constructor() {
    const hero = createApprovedHero.create();
    this.root = hero.group;
    this.root.name = 'Aren';
    this.body = hero.body;
    this.legL = hero.legL; this.legR = hero.legR;
    this.armL = hero.armL; this.armR = hero.armR;
    this.cloak = hero.cloak; this.tail = hero.tail; this.head = hero.head;
    this._hero = hero;
  }

  animate(dt, speed, runBlend) {
    const h = this._hero;
    h.t += dt;
    const k = clamp(speed / 3.0, 0, 1);
    const run = clamp(runBlend, 0, 1);
    h.phase += dt * (5 + run * 5) * (k > 0.05 ? 1 : 0);
    const s = Math.sin(h.phase);
    h.legL.rotation.x = s * 0.85 * k;
    h.legR.rotation.x = -s * 0.85 * k;
    h.armL.rotation.x = -s * 0.7 * k + Math.sin(h.t * 1.7) * 0.02;
    h.armR.rotation.x = s * 0.7 * k + Math.sin(h.t * 1.7 + 1) * 0.02;
    h.body.position.y = Math.abs(s) * 0.07 * k + Math.sin(h.t * 2) * 0.008 * (1-k);
    h.torso.rotation.x = 0.1 * k;
    h.head.rotation.x = -0.05 * k;
    h.head.rotation.y = Math.sin(h.t * 0.7) * 0.12 * (1-k);
    h.cloak.rotation.x = 0.1 + 0.5 * k + Math.sin(h.phase * 2) * 0.08 * k + Math.sin(h.t * 1.5) * 0.02;
    h.tail.rotation.x = 0.3 + 0.6 * k + Math.sin(h.phase * 2 + 1) * 0.15 * k;
    h.tail.rotation.z = Math.sin(h.t * 3 + h.phase) * 0.12;
  }

  dispose() {
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    this.root.traverse((o) => { if (o.material) { for (const m of (Array.isArray(o.material) ? o.material : [o.material])) m.dispose(); } });
  }
}
