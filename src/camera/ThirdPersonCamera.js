import * as THREE from 'three';
import { heightAt } from '../world/village/VillageMap.js';

const clamp = THREE.MathUtils.clamp;
const dampA = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

/** Third-person follow camera with manual orbit, delayed auto-recentering and collision-aware boom. */
export class ThirdPersonCamera {
  constructor({ collision, getTarget, getHeading = null, getSpeed = null, cfg, input, onClose }) {
    this.onClose = onClose;
    this.collision = collision;
    this.getTarget = getTarget;
    this.getHeading = getHeading;
    this.getSpeed = getSpeed;
    this.cfg = cfg;
    this.input = input;

    this.yaw = this.targetYaw = 0;
    this.pitch = this.targetPitch = this.effPitch = cfg.pitch;
    this.dist = cfg.distance;
    this.cur = cfg.distance;
    this.manualHold = 0;
    this.effAvoidYaw = 0;

    this.pivot = new THREE.Vector3();
    this._want = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._pos = new THREE.Vector3();
    this._first = true;
  }

  attach(rig) {
    rig.positionStiffness = 70;
    rig.lookStiffness = 70;
    this._first = true;
  }

  setDistance(d) { this.dist = clamp(d, this.cfg.minDistance, this.cfg.maxDistance); }

  setAngles(yaw, pitch) {
    this.targetYaw = this.yaw = yaw;
    this.targetPitch = this.pitch = this.effPitch = clamp(pitch, this.cfg.minPitch, this.cfg.maxPitch);
  }

  update(dt, rig) {
    const c = this.cfg;
    const inp = this.input;
    const look = inp.consumeLook();
    const manualInput = Math.abs(look.x) + Math.abs(look.y) > 0.0005;

    if (manualInput) this.manualHold = c.manualHoldSeconds;
    else this.manualHold = Math.max(0, this.manualHold - dt);

    this.targetYaw -= look.x;
    this.targetPitch = clamp(this.targetPitch + look.y * (c.invertY ? -1 : 1), c.minPitch, c.maxPitch);
    const minDistance = Math.min(c.maxDistance, Math.max(c.minDistance, 3.2));
    this.dist = clamp(this.dist + inp.consumeZoom(), minDistance, c.maxDistance);

    // While moving, gently return behind the character after the player stops manually orbiting.
    const speed = this.getSpeed ? this.getSpeed() : 0;
    if (!manualInput && this.manualHold <= 0 && this.getHeading && speed > c.autoFollowMinSpeed) {
      const behindYaw = this.getHeading() + Math.PI;
      const autoK = 1 - Math.exp(-c.autoYawSpeed * dt);
      this.targetYaw = dampA(this.targetYaw, behindYaw, autoK);
    }

    const smooth = 1 - Math.exp(-c.rotationSmoothing * dt);
    this.yaw = dampA(this.yaw, this.targetYaw, smooth);
    this.pitch += (this.targetPitch - this.pitch) * smooth;

    const target = this.getTarget();
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    this._want.set(target.x + cy * c.shoulder, target.y + c.lookHeight, target.z - sy * c.shoulder);
    if (this._first) {
      this.pivot.copy(this._want);
      this._first = false;
    } else {
      this.pivot.lerp(this._want, 1 - Math.exp(-c.followSmoothing * dt));
    }

    const p = this.pivot;
    const margin = c.collisionRadius;
    const want = this.dist + 0.1;

    // Test a small set of horizontal camera offsets as well as pitch angles.
    // This lets the camera move around nearby tree crowns instead of collapsing
    // the boom distance whenever a tree blocks the direct line behind Aren.
    const probe = (pitch, yaw) => {
      const cp = Math.cos(pitch);
      const dx = Math.sin(yaw) * cp;
      const dy = Math.sin(pitch);
      const dz = Math.cos(yaw) * cp;
      let hit = Infinity;

      for (const side of [0, -c.sideProbe, c.sideProbe]) {
        hit = Math.min(hit, this.collision.raycast(
          p.x + Math.cos(yaw) * side, p.y, p.z - Math.sin(yaw) * side,
          dx, dy, dz, want, margin,
        ));
      }

      for (let distance = 0.5; distance <= want; distance += 0.5) {
        if (p.y + dy * distance < heightAt(p.x + dx * distance, p.z + dz * distance) + c.groundClearance) {
          hit = Math.min(hit, Math.max(0, distance - 0.5));
          break;
        }
      }
      return { hit, dx, dy, dz, pitch, yaw };
    };

    const pitchCandidates = [
      this.pitch,
      this.pitch + 0.16,
      this.pitch + 0.32,
      this.pitch - 0.14,
      this.pitch - 0.28,
    ].map((v) => clamp(v, c.minPitch, c.maxPitchBlocked));

    // Prefer the normal rear view, but allow a gentle sideways detour around trees.
    const yawOffsets = [0, -0.22, 0.22, -0.42, 0.42, -0.62, 0.62];
    let best = null;
    let bestScore = -Infinity;
    for (const offset of yawOffsets) {
      const candidateYaw = this.yaw + offset;
      for (const candidatePitch of pitchCandidates) {
        const result = probe(candidatePitch, candidateYaw);
        const clearance = Math.min(want, result.hit);
        const score = clearance
          - Math.abs(candidatePitch - this.pitch) * c.pitchChangePenalty
          - Math.abs(offset) * 2.0;
        if (score > bestScore) {
          bestScore = score;
          best = result;
        }
      }
    }

    // Smooth the avoidance turn so the camera never snaps sideways.
    const wantedAvoidYaw = best ? best.yaw - this.yaw : 0;
    this.effAvoidYaw += (wantedAvoidYaw - this.effAvoidYaw) * (1 - Math.exp(-5.5 * dt));
    const cameraYaw = this.yaw + this.effAvoidYaw;
    const chosenPitch = best?.pitch ?? this.pitch;
    const pitchRate = chosenPitch > this.effPitch ? c.pitchRiseSmoothing : c.pitchFallSmoothing;
    this.effPitch += (chosenPitch - this.effPitch) * (1 - Math.exp(-pitchRate * dt));
    this.effPitch = clamp(this.effPitch, c.minPitch, c.maxPitchBlocked);

    // Re-probe at the smoothed pitch before positioning the camera.
    const minBoom = Math.min(this.dist, 3.2);
    let result = probe(this.effPitch, cameraYaw);
    if (result.hit - margin < minBoom && best?.hit > result.hit) result = best;
    const direction = this._dir.set(result.dx, result.dy, result.dz);
    const safeDistance = clamp(result.hit - margin, minBoom, this.dist);

    const distanceRate = safeDistance < this.cur ? c.snapIn : c.relaxOut;
    this.cur += (safeDistance - this.cur) * (1 - Math.exp(-distanceRate * dt));
    this.cur = clamp(this.cur, minBoom, safeDistance + 0.08);

    this._pos.set(
      p.x + direction.x * this.cur,
      p.y + direction.y * this.cur,
      p.z + direction.z * this.cur,
    );

    const floor = heightAt(this._pos.x, this._pos.z) + c.groundClearance;
    if (this._pos.y < floor) this._pos.y = floor;

    rig.position.copy(this._pos);
    rig.lookTarget.copy(p);
    this.onClose?.(this.cur);
  }
}
