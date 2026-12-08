import * as THREE from 'three';
import { Aren } from './Aren.js';
import { groundHeight, waterDepth, onBridge, BOUNDS } from '../world/village/VillageMap.js';

const _from = new THREE.Vector3();
const shortest = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/**
 * Third-person locomotion: camera-relative stick input -> smoothed velocity (walk..run by stick deflection) ->
 * sub-stepped movement with sliding collision (houses, trees, rocks, fences, rails), deep-water and steep-slope blocking.
 */
export class PlayerController {
  constructor(collision, cfg) {
    this.collision = collision; this.cfg = cfg;
    this.model = new Aren();
    this.position = new THREE.Vector3();
    this.vel = new THREE.Vector2();        // world x/z velocity
    this.heading = 0; this.speed = 0;
    this._dir = new THREE.Vector2();
  }

  get object() { return this.model.root; }

  teleport(x, z, heading = 0) {
    this.position.set(x, groundHeight(x, z), z); this.vel.set(0, 0); this.heading = heading; this._sync();
  }

  /** Terrain rules that are not "objects": the river is a wall (except on the bridge), cliffs are too steep, the valley is bounded. */
  _blocked(x, z, ox, oz) {
    if (Math.hypot(x - BOUNDS.cx, z - BOUNDS.cz) > BOUNDS.r) return true;
    if (waterDepth(x, z) > 0.4 && !onBridge(x, z)) return true;
    const dist = Math.hypot(x - ox, z - oz);
    return dist > 1e-5 && (groundHeight(x, z) - groundHeight(ox, oz)) / dist > 1.0;
  }

  /** stick: {x: right, y: forward, mag 0..1}; yaw = camera yaw. */
  update(dt, stick, yaw) {
    const c = this.cfg, mag = Math.min(1, stick.mag);
    let target = 0;
    if (mag > 0.001) target = mag < 0.55 ? c.walkSpeed * (mag / 0.55) : c.walkSpeed + (c.runSpeed - c.walkSpeed) * Math.min(1, (mag - 0.55) / 0.35);
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    if (mag > 0.001) { // forward = (-sin, -cos), right = (cos, -sin) for a camera orbiting at angle `yaw`
      this._dir.set(-sy * stick.y + cy * stick.x, -cy * stick.y - sy * stick.x).normalize();
    }
    const tx = mag > 0.001 ? this._dir.x * target : 0, tz = mag > 0.001 ? this._dir.y * target : 0;
    const rate = target > this.speed ? c.accel : c.decel;
    const k = 1 - Math.exp(-rate * dt);
    this.vel.x += (tx - this.vel.x) * k; this.vel.y += (tz - this.vel.y) * k;
    if (target === 0 && this.vel.lengthSq() < 0.0025) this.vel.set(0, 0);

    const stepLen = 0.25, total = Math.hypot(this.vel.x, this.vel.y) * dt, n = Math.max(1, Math.ceil(total / stepLen));
    const sx = (this.vel.x * dt) / n, sz = (this.vel.y * dt) / n, p = this.position;
    for (let i = 0; i < n; i++) {
      _from.copy(p);
      if (!this._blocked(p.x + sx, p.z, p.x, p.z)) p.x += sx;
      if (!this._blocked(p.x, p.z + sz, p.x, p.z)) p.z += sz;
      if (this.collision.resolve(p, this.cfg.radius, p.y) && this._blocked(p.x, p.z, _from.x, _from.z)) { p.x = _from.x; p.z = _from.z; }
    }

    const moved = Math.hypot(p.x - _from.x, p.z - _from.z); void moved;
    this.speed = Math.hypot(this.vel.x, this.vel.y);

    const gy = groundHeight(p.x, p.z);
    if (Math.abs(gy - p.y) > 0.7) p.y = gy; else p.y += (gy - p.y) * (1 - Math.exp(-22 * dt)); // no jitter on bumpy ground

    if (this.speed > 0.15) this.heading += shortest(this.heading, Math.atan2(this.vel.x, this.vel.y)) * (1 - Math.exp(-14 * dt));
    this.model.animate(dt, this.speed, THREE.MathUtils.smoothstep(this.speed, c.walkSpeed + 0.6, c.runSpeed - 0.4));
    this._sync();
  }

  _sync() { this.model.root.position.set(this.position.x, this.position.y - 0.02, this.position.z); this.model.root.rotation.y = this.heading; }

  dispose() { this.model.dispose(); }
}
