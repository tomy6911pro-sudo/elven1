import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_URL = './assets/models/characters/Aren_Final.glb?v=mobile-1';
// Aren is the younger brother: he must stay a little shorter than Samen (2.15) and Mahtab (2.0),
// so every character ends up at a known real-world height whatever the source model's scale is.
const TARGET_HEIGHT = 1.85;

export class Aren {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Aren';

    this.mixer = null;
    this.actions = {};
    this.activeAction = null;
    this.model = null;
    this.isLoaded = false;

    this.ready = this._loadModel();
  }

  _loadModel() {
    const loader = new GLTFLoader();
    return loader.loadAsync(MODEL_URL).then(
      (gltf) => {
        const model = gltf.scene;
        this.model = model;

        // Normalise: scale to TARGET_HEIGHT, centre the model on its own feet and put those feet at y = 0,
        // exactly like Samen.js / Mahtab.js do. Without this the exported scale is anyone's guess.
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);

        const scaleFactor = TARGET_HEIGHT / (size.y || TARGET_HEIGHT);
        model.scale.setScalar(scaleFactor);

        box.setFromObject(model);
        model.position.x = -((box.min.x + box.max.x) / 2);
        model.position.z = -((box.min.z + box.max.z) / 2);
        model.position.y = -box.min.y;

        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        this.root.add(model);

        if (gltf.animations && gltf.animations.length > 0) {
          this.mixer = new THREE.AnimationMixer(model);
          for (const clip of gltf.animations) {
            this.actions[clip.name] = this.mixer.clipAction(clip);
          }
        }

        this.isLoaded = true;
        return true;
      },
      (err) => {
        console.error('Failed to load Aren_Final.glb:', err);
        return false;
      }
    );
  }

  _playAction(name, fadeDuration = 0.2) {
    const next = this.actions[name];
    if (!next || this.activeAction === next) return;

    next.enabled = true;
    next.reset();
    next.setEffectiveTimeScale(1);
    next.setEffectiveWeight(1);

    if (this.activeAction) {
      next.crossFadeFrom(this.activeAction, fadeDuration, true);
    } else {
      next.fadeIn(fadeDuration);
    }

    next.play();
    this.activeAction = next;
  }

  _stopActions(fadeDuration = 0.2) {
    if (!this.activeAction) return;
    this.activeAction.fadeOut(fadeDuration);
    this.activeAction = null;
  }

  animate(dt, speed, runBlend) {
    if (this.mixer) {
      this.mixer.update(dt);
    }

    if (!this.isLoaded) return;

    if (speed > 0.15) {
      if (runBlend > 0.35 && this.actions['Running']) {
        this._playAction('Running', 0.2);
      } else if (this.actions['Walking']) {
        this._playAction('Walking', 0.2);
      }
    } else if (this.actions['Idle']) {
      // Some exports do name their standing clip; prefer it over freezing the walk cycle's last pose.
      this._playAction('Idle', 0.25);
    } else {
      // مدل شما کلیپ Idle ندارد؛ با توقف حرکت، انیمیشن فعلی به‌نرمی متوقف می‌شود
      this._stopActions(0.2);
    }
  }

  dispose() {
    if (this.mixer) {
      this.mixer.stopAllAction();
    }
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
  }
}
