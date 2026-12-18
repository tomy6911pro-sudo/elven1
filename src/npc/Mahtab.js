import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { groundHeight } from '../world/village/VillageMap.js';

const MODEL_URL = './assets/models/npc/mahtab.glb?v=mobile-1';
// قد مهتاب به اندازه یک فرد بزرگسال نسبت به آرن
const TARGET_HEIGHT = 2.0;

export class Mahtab {
  constructor({ scale = 1.0 } = {}) {
    this.root = new THREE.Group();
    this.root.name = 'Mahtab';

    this.head = new THREE.Object3D();
    this.head.position.set(0, 1.8, 0);
    this.root.add(this.head);

    // اتصال بازوی راست برای تحویل سینی غذا در سینماتیک
    this.armR = new THREE.Object3D();
    this.armR.position.set(0.4, 1.4, 0.2);
    this.root.add(this.armR);

    this.state = 'idle';
    this.loadedModel = null;
    this.placeholderMesh = null;

    this._buildFallback();
    this._loadModel();
  }

  _loadModel() {
    const loader = new GLTFLoader();
    loader.load(
      MODEL_URL,
      (gltf) => {
        const model = gltf.scene;
        model.name = 'Mahtab_GLB';

        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const currentHeight = size.y || 1.68;
        const scaleFactor = TARGET_HEIGHT / currentHeight;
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

        if (this.placeholderMesh) {
          this.root.remove(this.placeholderMesh);
          this.placeholderMesh = null;
        }

        this.loadedModel = model;
        this.root.add(model);
        console.log('[ELVEN] Mahtab GLB loaded:', MODEL_URL);
      },
      undefined,
      (err) => {
        console.warn('[ELVEN] Mahtab GLB load failed, keeping fallback:', err);
      }
    );
  }

  _buildFallback() {
    const bodyGeo = new THREE.CylinderGeometry(0.3, 0.42, 1.4, 12);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x8a4f7d, roughness: 0.8 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.7;
    this.placeholderMesh = body;
    this.root.add(body);
  }

  setPosition(x, z, heading = 0) {
    const y = typeof groundHeight === 'function' ? groundHeight(x, z) - 0.02 : 0;
    this.root.position.set(x, y, z);
    this.root.rotation.y = heading;
  }

  lookAt(x, z) {
    const dx = x - this.root.position.x;
    const dz = z - this.root.position.z;
    if (Math.hypot(dx, dz) > 0.001) {
      this.root.rotation.y = Math.atan2(dx, dz);
    }
  }

  setState(state) {
    this.state = state;
  }

  update(dt, playerPos) {
    if (playerPos && this.state !== 'talking') {
      this.lookAt(playerPos.x, playerPos.z);
    }
  }

  dispose() {
    if (this.loadedModel) {
      this.loadedModel.traverse((child) => {
        if (child.isMesh) {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material?.dispose();
          }
        }
      });
    }
  }
}
