import * as THREE from 'three';

const _o = new THREE.Object3D(), _col = new THREE.Color();

/**
 * Many copies of one geometry, split into spatial cells: each cell is its own InstancedMesh with a real bounding
 * sphere, so the camera frustum AND the (small, player-following) shadow frustum skip everything out of view.
 * Instances must be added in random order so setFraction() thins the population evenly (quality scaling).
 */
export class ChunkedInstances {
  constructor(geometry, material, { cell = 40, castShadow = false, receiveShadow = true, name = '' } = {}) {
    this.geometry = geometry; this.material = material; this.cell = cell;
    this.castShadow = castShadow; this.receiveShadow = receiveShadow; this.name = name;
    this.group = new THREE.Group(); this.group.name = name;
    this._cells = new Map(); this.meshes = []; this.total = 0;
  }

  add(x, y, z, rotY = 0, sx = 1, sy = sx, sz = sx, color = null, tiltX = 0, tiltZ = 0) {
    const key = Math.floor(x / this.cell) * 4096 + Math.floor(z / this.cell);
    let c = this._cells.get(key);
    if (!c) this._cells.set(key, (c = { m: [], c: [], hasColor: false }));
    _o.position.set(x, y, z); _o.rotation.set(tiltX, rotY, tiltZ); _o.scale.set(sx, sy, sz); _o.updateMatrix();
    c.m.push(..._o.matrix.elements);
    if (color) { c.hasColor = true; c.c.push(color.r, color.g, color.b); } else c.c.push(1, 1, 1);
    this.total++;
  }

  build() {
    for (const c of this._cells.values()) {
      const n = c.m.length / 16;
      const mesh = new THREE.InstancedMesh(this.geometry, this.material, n);
      mesh.instanceMatrix.array.set(c.m); mesh.instanceMatrix.needsUpdate = true;
      if (c.hasColor) { mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(c.c), 3); }
      mesh.castShadow = this.castShadow; mesh.receiveShadow = this.receiveShadow; mesh.name = this.name;
      mesh.computeBoundingSphere();
      mesh.userData.full = n;
      this.group.add(mesh); this.meshes.push(mesh);
    }
    this._cells.clear();
    return this;
  }

  setFraction(f) { const k = Math.min(1, Math.max(0, f)); for (const m of this.meshes) m.count = Math.floor(m.userData.full * k); }
}

export const tintColor = (rng, r = 0.1, g = 0.1, b = 0.1) => _col.setRGB(1 + (rng() - 0.5) * 2 * r, 1 + (rng() - 0.5) * 2 * g, 1 + (rng() - 0.5) * 2 * b).clone();
