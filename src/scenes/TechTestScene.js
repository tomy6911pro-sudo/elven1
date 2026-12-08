import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { paint } from '../core/Async.js';
import { createMaterials } from '../world/Materials.js';
import { createRng } from '../world/Random.js';
import { createTerrain, heightAt } from '../world/Terrain.js';
import { Atmosphere } from '../world/Atmosphere.js';
import { createForest, createBushes, createGrass } from '../world/Vegetation.js';
import { createRocks, createShrine } from '../world/Props.js';
import { createCottage, createTower, createArchway } from '../world/Buildings.js';
import { LAYOUT } from '../world/Layout.js';

// Temporary technical scene: proves renderer, lighting, shadows, fog, instancing, camera and loading flow.
// 100% procedural (no external files). It is NOT the village of Elven.
export class TechTestScene extends BaseScene {
  staticShadows = true; // nothing that casts shadows moves

  constructor(engine) {
    super(engine, 'Technical Test Scene');
    this.density = []; this.grass = null; this.atmosphere = null; this.shrine = null;
    this._pos = new THREE.Vector3(); this._look = new THREE.Vector3(0, 4.5, 4);
  }

  async load(report) {
    const M = this.materials = createMaterials();
    const rng = createRng(20240611);
    const put = (obj, x, z, rot = 0) => { obj.position.set(x, heightAt(x, z), z); obj.rotation.y = rot; this.scene.add(obj); };
    const steps = [
      ['ساخت آسمان و جو', () => {
        this.atmosphere = new Atmosphere(this.engine.renderer.three, this.scene);
        this.atmosphere.build();
      }],
      ['شکل‌دادن زمین', () => this.scene.add(createTerrain(M.terrain))],
      ['کاشت جنگل', () => { const f = createForest(M, rng); this.scene.add(f.group); this.density.push(f); }],
      ['چیدن صخره‌ها و گیاهان', () => {
        const rocks = createRocks(M, rng), bushes = createBushes(M, rng);
        this.grass = createGrass(M, rng);
        this.scene.add(rocks.mesh, bushes.mesh, this.grass.mesh);
        this.density.push(rocks, bushes);
      }],
      ['برپایی سازه‌ها', () => {
        const L = LAYOUT;
        put(createCottage(M), L.cottageA.x, L.cottageA.z, L.cottageA.rot);
        put(createCottage(M, { w: 8.5, d: 6, h: 3.6, roofKey: 'roofSlate' }), L.cottageB.x, L.cottageB.z, L.cottageB.rot);
        put(createTower(M), L.tower.x, L.tower.z, 0.3);
        put(createArchway(M), L.arch.x, L.arch.z, L.arch.rot);
        this.shrine = createShrine(M, rng);
        this.scene.add(this.shrine.group);
      }],
    ];
    for (let i = 0; i < steps.length; i++) {
      report(i / steps.length, steps[i][0]);
      await paint();
      steps[i][1]();
    }
    report(1, 'ساخت صحنه کامل شد');
  }

  enter() {
    this._orbit(0, 0);
    this.cameraRig.moveTo(this._pos, { immediate: true });
    this.cameraRig.lookAt(this._look, { immediate: true });
  }

  _orbit(t) {
    // Slow automatic orbit: demonstrates the smoothed camera rig. There is intentionally no player control yet.
    const a = t * 0.045 + 0.6, r = 36 + Math.sin(t * 0.09) * 4, h = 8 + Math.sin(t * 0.07) * 1.8;
    this._pos.set(Math.cos(a) * r, h, Math.sin(a) * r + 4);
  }

  update(dt, time) {
    this._orbit(time);
    this.cameraRig.moveTo(this._pos);
    super.update(dt, time);
    this.atmosphere.update(dt, time, this.camera);
    this.shrine.update(time);
  }

  onGraphicsChanged(values) {
    super.onGraphicsChanged(values);
    this.atmosphere.applyQuality(values);
    for (const d of this.density) d.setDensity(values.density);
    this.grass.setDensity(values.grass);
  }

  onContextRestored() { this.atmosphere.rebuildEnvironment(); }

  dispose() {
    this.atmosphere?.dispose();
    super.dispose();
  }
}
