import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { paint } from '../core/Async.js';
import { CONFIG } from '../config.js';
import { Atmosphere } from '../world/Atmosphere.js';
import { createRng } from '../world/Random.js';
import { createVillageMaterials } from '../world/village/VillageMaterials.js';
import { createTerrain, createFarMountains } from '../world/village/VillageTerrain.js';
import { createRiver } from '../world/village/River.js';
import { buildHouses } from '../world/village/Houses.js';
import { buildBridge } from '../world/village/Bridge.js';
import { buildProps } from '../world/village/Props.js';
import { createVegetation } from '../world/village/VillageVegetation.js';
import { setSpurs, nearestPathPoint } from '../world/village/VillageMap.js';
import { Collision } from '../player/Collision.js';
import { PlayerController } from '../player/PlayerController.js';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera.js';
import { TouchControls } from '../input/TouchControls.js';
import { PerformanceGovernor } from '../graphics/PerformanceGovernor.js';

const SPAWN = { x: 5.2, z: 19.5, heading: Math.PI * 0.95, yaw: 0.55 };
const _right = new THREE.Vector3(), _up = new THREE.Vector3(), _t = new THREE.Vector3();

// Explorable part of the village of Elven: terrain + river + waterfall + bridge + five houses + forest, with Aren,
// a third-person camera and touch controls. All content is procedural (no external files to download).
export class VillageScene extends BaseScene {
  staticShadows = false; // the shadow frustum follows the player

  constructor(engine) {
    super(engine, 'Village of Elven');
    this.collision = new Collision(8);
    this._shadowHalf = 34;
  }

  async load(report) {
    const R = this.engine.renderer.three, M = this.M = createVillageMaterials(), rng = createRng(20260611), scene = this.scene;
    this._prevTone = [R.toneMapping, R.toneMappingExposure];
    R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1.0;
    let houses = null;
    const mesh = (geo, mat, { cast = true, receive = true, name = '' } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name; scene.add(m); return m; };

    const steps = [
      ['ساخت آسمان و نور', () => {
        const a = this.atmosphere = new Atmosphere(R, scene, { sunElevation: 44, sunAzimuth: 225, fogDensity: 0.0046 });
        a.build();
        const u = a.uniforms; u.uZenith.value.set(0x3b82d6); u.uMid.value.set(0x86c3f0); u.uHorizon.value.set(0xdcebee); u.uSunColor.value.set(0xfff0d0);
        scene.fog.color.set(0xd2e6ea);
        a.sun.color.set(0xfff0d6); a.sun.intensity = 3.3;
        a.hemi.color.set(0xbfe3ff); a.hemi.groundColor.set(0x7fa04a); a.hemi.intensity = 1.05;
        a.rebuildEnvironment(); scene.environmentIntensity = 0.55;
        const sh = a.sun.shadow; sh.camera.far = 320; sh.bias = -0.0005; sh.normalBias = 0.06;
      }],
      ['برپایی خانه‌ها', () => {
        houses = buildHouses(rng);
        houses.colliders.forEach((c) => this.collision.add(c));
        setSpurs(houses.doors.map((d) => { const p = nearestPathPoint(d.x, d.z); return p ? [d.x, d.z, p[0], p[1]] : null; }).filter(Boolean));
      }],
      ['شکل‌دادن زمین و کوهستان', () => { scene.add(createTerrain(M.terrain), createFarMountains(M.solid)); }],
      ['جاری‌کردن رودخانه و آبشار', () => { this.river = createRiver(); scene.add(this.river.mesh); }],
      ['ساخت خانه‌ها و پل', () => {
        mesh(houses.solid, M.solid, { name: 'Houses' }); mesh(houses.glow, M.glow, { cast: false, receive: false, name: 'WindowGlow' });
        const br = buildBridge(rng); mesh(br.geometry, M.solid, { name: 'Bridge' }); br.colliders.forEach((c) => this.collision.add(c));
      }],
      ['چیدن بشکه‌ها، گاری و حصارها', () => {
        const pr = buildProps(rng, houses.doors); mesh(pr.solid, M.solid, { name: 'Props' }); mesh(pr.glow, M.glow, { cast: false, receive: false, name: 'LampGlow' });
        pr.colliders.forEach((c) => this.collision.add(c));
      }],
      ['کاشت جنگل، علف و گل', () => {
        this.veg = createVegetation({ rng, M, collision: this.collision, flowerSpots: houses.flowerSpots });
        scene.add(this.veg.group);
      }],
      ['آماده‌سازی آرِن', () => {
        this.player = new PlayerController(this.collision, CONFIG.player);
        scene.add(this.player.object);
        this.input = { consumeLook: () => ({ x: 0, y: 0 }), consumeZoom: () => 0 };
        this.tpc = new ThirdPersonCamera({ collision: this.collision, getTarget: () => this.player.position, getHeading: () => this.player.heading, getSpeed: () => this.player.speed, cfg: CONFIG.cameraRig, input: this.input, onClose: (d) => { this.player.object.visible = d > 1.05; } });
        this.player.teleport(SPAWN.x, SPAWN.z, SPAWN.heading);
        this.tpc.setAngles(SPAWN.yaw, CONFIG.cameraRig.pitch);
      }],
    ];
    for (let i = 0; i < steps.length; i++) { report(i / steps.length, steps[i][0]); await paint(); steps[i][1](); }
    report(1, 'دهکده آماده است');
  }

  enter() {
    this.controls = new TouchControls(this.engine, { sensitivity: CONFIG.cameraRig.sensitivity });
    this.tpc.input = this.controls;
    this.cameraRig.setController(this.tpc);
    this.cameraRig.update(0.016);                      // compute a first frame, then jump there (no fly-in)
    this.cameraRig.moveTo(this.cameraRig.position, { immediate: true }); this.cameraRig.lookAt(this.cameraRig.lookTarget, { immediate: true });
    if (!this.engine.governor) this.engine.governor = this.engine.addSystem(new PerformanceGovernor());
    if (this.engine.debugEnabled) window.__village = this;
  }

  exit() { this.controls?.dispose(); this.controls = null; this.cameraRig.setController(null); }

  update(dt, time) {
    const stick = this.controls.poll();
    this.player.update(dt, stick, this.tpc.yaw);
    this._followSun();
    super.update(dt, time);                            // camera rig (runs the third-person controller)
    this.atmosphere.update(dt, time, this.camera);
    this.river.update(time); this.veg.update(time);
  }

  /** Keeps the small, sharp shadow frustum centred on the player, snapped to shadow-map texels so shadows never shimmer. */
  _followSun() {
    const a = this.atmosphere, sun = a.sun, d = a.sunDir, p = this.player.position;
    const texel = (2 * this._shadowHalf) / (sun.shadow.mapSize.x || 1024);
    _right.crossVectors(_up.set(0, 1, 0), d).normalize(); _up.crossVectors(d, _right).normalize();
    const px = Math.round(p.dot(_right) / texel) * texel, py = Math.round(p.dot(_up) / texel) * texel;
    _t.copy(_right).multiplyScalar(px).addScaledVector(_up, py).addScaledVector(d, p.dot(d));
    sun.target.position.copy(_t); sun.position.copy(_t).addScaledVector(d, 130); sun.target.updateMatrixWorld();
  }

  onGraphicsChanged(v) {
    super.onGraphicsChanged(v);
    this.atmosphere.applyQuality(v); this.veg.setQuality(v);
    this._shadowHalf = v.shadows.mapSize >= 2048 ? 42 : v.shadows.mapSize >= 1024 ? 34 : 28;
    const c = this.atmosphere.sun.shadow.camera; c.left = c.bottom = -this._shadowHalf; c.right = c.top = this._shadowHalf; c.updateProjectionMatrix();
  }

  onContextRestored() { this.atmosphere.rebuildEnvironment(); }

  dispose() {
    this.controls?.dispose(); this.player?.dispose(); this.atmosphere?.dispose();
    const R = this.engine.renderer?.three; if (R && this._prevTone) { R.toneMapping = this._prevTone[0]; R.toneMappingExposure = this._prevTone[1]; }
    for (const k of Object.keys(this.M ?? {})) this.M[k]?.dispose?.();
    super.dispose();
  }
}
