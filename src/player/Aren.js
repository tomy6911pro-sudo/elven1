import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MODEL_URL = './assets/models/characters/Aren_Final.glb';

export class Aren {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'Aren';

    this.mixer = null;
    this.actions = {};
    this.activeAction = null;
    this.model = null;
    this.isLoaded = false;

    this._loadModel();
  }

  _loadModel() {
    const loader = new GLTFLoader();
    loader.load(
      MODEL_URL,
      (gltf) => {
        const model = gltf.scene;
        this.model = model;

        // در صورت بزرگ یا کوچک بودن مدل روی صحنه، فقط این مقدار scale و position.y را تنظیم کنید
        model.scale.set(1, 1, 1);
        model.position.set(0, 0, 0);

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
      },
      undefined,
      (err) => {
        console.error('Failed to load Aren_Final.glb:', err);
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
