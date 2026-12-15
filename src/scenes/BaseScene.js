import * as THREE from 'three';
import { CameraRig } from '../camera/CameraRig.js';
import { CONFIG } from '../config.js';
import { disposeObject3D } from '../world/dispose.js';

// Base class for every scene (test scene now; village, dungeons, cutscene stages later).
export class BaseScene {
  /** Set true for scenes whose shadow casters never move: shadows are then rendered once, not every frame. */
  staticShadows = false;

  constructor(engine, name) {
    this.engine = engine;
    this.name = name;
    this.scene = new THREE.Scene();
    this.cameraRig = new CameraRig({ ...CONFIG.camera, aspect: engine.renderer.size.width / engine.renderer.size.height });
    this._shadowType = null;
  }

  get camera() { return this.cameraRig.camera; }

  /** Build content. Call report(0..1, label) as you go; use engine.assets for external files. */
  async load(/* report */) {}
  enter() {}
  exit() {}
  update(dt /* , time */) { this.cameraRig.update(dt); }
  onResize({ width, height }) { this.cameraRig.setAspect(width / height); }

  onGraphicsChanged(values) {
    // Changing the shadow filter type requires shaders to be rebuilt.
    if (this._shadowType !== null && this._shadowType !== values.shadows.type) {
      this.scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) m.needsUpdate = true; });
    }
    this._shadowType = values.shadows.type;
    this.engine.renderer.requestShadowUpdate();
  }

  /** After a WebGL context restore, GPU-only resources (render targets) must be rebuilt here. */
  onContextRestored() {}

  dispose() {
    this.cameraRig.dispose();
    disposeObject3D(this.scene);
    this.scene.environment?.dispose?.();
    this.scene.clear();
  }
}
