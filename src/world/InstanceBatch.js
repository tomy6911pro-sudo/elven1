import * as THREE from 'three';

const _o = new THREE.Object3D();

// Thin wrapper over InstancedMesh: push() instances, finish() once, setFraction() for quality scaling.
// Frustum culling is off because the whole test world sits inside the view distance.
export class InstanceBatch {
  constructor(geometry, material, max, { castShadow = true, receiveShadow = true, name = '' } = {}) {
    this.max = max; this.n = 0; this.full = 0;
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.name = name; this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.castShadow = castShadow; this.mesh.receiveShadow = receiveShadow;
  }
  push(x, y, z, rotY, sx, sy = sx, sz = sx, color = null) {
    if (this.n >= this.max) return false;
    _o.position.set(x, y, z); _o.rotation.set(0, rotY, 0); _o.scale.set(sx, sy, sz); _o.updateMatrix();
    this.mesh.setMatrixAt(this.n, _o.matrix);
    if (color) this.mesh.setColorAt(this.n, color);
    this.n++;
    return true;
  }
  finish() {
    this.full = this.n; this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  /** Instances are generated in random order, so truncating the count thins the population evenly. */
  setFraction(f) { this.mesh.count = Math.floor(this.full * Math.min(1, Math.max(0, f))); }
}
