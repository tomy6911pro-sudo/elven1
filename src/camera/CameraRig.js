import * as THREE from 'three';

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Reusable camera: smoothed position / look-at / FOV, optional controller (future third-person follow)
// and scripted transitions (future cinematics). No allocations in update().
export class CameraRig {
  constructor({ fov = 55, near = 0.3, far = 1500, aspect = 16 / 9 } = {}) {
    this.camera = new THREE.PerspectiveCamera(fov, aspect, near, far);
    this.position = new THREE.Vector3(0, 6, 24); // desired position
    this.lookTarget = new THREE.Vector3(0, 3, 0); // desired look-at point
    this.targetFov = fov;
    this.positionStiffness = 4; this.lookStiffness = 6; this.fovStiffness = 5; // higher = snappier
    this.controller = null; // { update(dt, rig), attach?(rig), detach?(rig) }
    this._look = new THREE.Vector3().copy(this.lookTarget);
    this._tr = null;
    this._from = new THREE.Vector3(); this._fromLook = new THREE.Vector3();
    this.snap();
  }

  setAspect(aspect) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
  setFov(fov, { immediate = false } = {}) {
    this.targetFov = fov;
    if (immediate) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
  }
  moveTo(v, { immediate = false } = {}) { this.position.copy(v); if (immediate) this.camera.position.copy(v); }
  lookAt(v, { immediate = false } = {}) { this.lookTarget.copy(v); if (immediate) { this._look.copy(v); this.camera.lookAt(v); } }
  snap() {
    this.camera.position.copy(this.position); this._look.copy(this.lookTarget);
    this.camera.fov = this.targetFov; this.camera.updateProjectionMatrix(); this.camera.lookAt(this._look);
  }

  setController(controller) {
    this.controller?.detach?.(this);
    this.controller = controller;
    controller?.attach?.(this);
  }

  /** Scripted move. Resolves true when finished, false if interrupted by another transition. */
  transitionTo({ position, lookAt, fov, duration = 2, ease = easeInOutCubic }) {
    this._tr?.resolve(false);
    this._from.copy(this.camera.position); this._fromLook.copy(this._look);
    return new Promise((resolve) => {
      this._tr = {
        t: 0, duration: Math.max(0.001, duration), ease, resolve,
        to: position ? position.clone() : null, toLook: lookAt ? lookAt.clone() : null,
        fovFrom: this.camera.fov, fovTo: fov ?? null,
      };
    });
  }

  update(dt) {
    const tr = this._tr;
    if (tr) {
      tr.t = Math.min(1, tr.t + dt / tr.duration);
      const k = tr.ease(tr.t);
      if (tr.to) { this.camera.position.lerpVectors(this._from, tr.to, k); this.position.copy(this.camera.position); }
      if (tr.toLook) { this._look.lerpVectors(this._fromLook, tr.toLook, k); this.lookTarget.copy(this._look); }
      if (tr.fovTo !== null) { this.camera.fov = tr.fovFrom + (tr.fovTo - tr.fovFrom) * k; this.targetFov = this.camera.fov; this.camera.updateProjectionMatrix(); }
      if (tr.t >= 1) { this._tr = null; tr.resolve(true); }
    } else {
      this.controller?.update(dt, this);
      this.camera.position.lerp(this.position, 1 - Math.exp(-this.positionStiffness * dt));
      this._look.lerp(this.lookTarget, 1 - Math.exp(-this.lookStiffness * dt));
      if (Math.abs(this.camera.fov - this.targetFov) > 0.01) {
        this.camera.fov += (this.targetFov - this.camera.fov) * (1 - Math.exp(-this.fovStiffness * dt));
        this.camera.updateProjectionMatrix();
      }
    }
    this.camera.lookAt(this._look);
  }

  dispose() { this._tr?.resolve(false); this._tr = null; this.setController(null); }
}
