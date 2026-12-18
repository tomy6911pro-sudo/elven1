import * as THREE from 'three';
import { BRIDGE, groundHeight } from '../world/village/VillageMap.js';
import { Samen } from '../npc/Samen.js';
import { PartOneEnding } from './PartOneEnding.js';
import { backgroundMusic } from '../audio/BackgroundMusic.js';
import { MusicTrack } from '../audio/MusicBus.js';

const VOICE_URL = new URL('../../assets/audio/aren-night-return.mp3', import.meta.url).href;

export class NightReturn {
  constructor(village, quest) {
    this.village = village;
    this.quest = quest;
    const { scene, atmosphere, player, cameraRig: rig } = village;
    this.controller = rig.controller;
    this.fov = rig.targetFov;
    this.phase = 'behind';
    this.elapsed = 0;
    this.voice = new Audio(VOICE_URL);
    this.voice.preload = 'auto';
    backgroundMusic.suspendForRiddle(0);
    this.music = new MusicTrack(new URL('../../assets/audio/village-night.mp3', import.meta.url).href, { loop: true });
    this.music.volume = .30;
    this.startMusic = () => { if (this.music.paused) this.music.play().catch(() => {}); };
    window.addEventListener('pointerdown', this.startMusic);
    this.startMusic();
    quest.gate.root.visible = false;
    quest.interactBtn.hidden = true;
    quest.hud.setObjective('از پل به خانهٔ سامن برگرد.');
    atmosphere.uniforms.uZenith.value.set(0x020514);
    atmosphere.uniforms.uMid.value.set(0x080f24);
    atmosphere.uniforms.uHorizon.value.set(0x121d32);
    atmosphere.uniforms.uSunColor.value.set(0);
    scene.fog.color.set(0x121d32);
    atmosphere.sun.color.set(0x849eff);
    atmosphere.sun.intensity = .18;
    atmosphere.hemi.color.set(0x91a9f3);
    atmosphere.hemi.groundColor.set(0x444052);
    atmosphere.hemi.intensity = .30;
    scene.environmentIntensity = .08;
    for (const name of ['WindowGlow', 'LampGlow']) {
      const mesh = scene.getObjectByName(name);
      if (mesh) mesh.visible = true;
    }
    this.decor = new THREE.Group();
    scene.add(this.decor);
    const stars = [];
    let seed = 243;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 1150; i++) {
      const y = .03 + random() * .97, a = random() * 2 * Math.PI, w = Math.sqrt(1 - y * y);
      stars.push(400 * w * Math.cos(a), 400 * y, 400 * w * Math.sin(a));
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
    this.stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: 0xc4d8ff, size: 1.55, fog: false, toneMapped: false }));
    this.stars.frustumCulled = false;
    this.decor.add(this.stars);
    for (const [x, y, z] of village.nightLampPositions || []) {
      const light = new THREE.PointLight(0xffae58, 28, 12, 2);
      light.position.set(x, y, z);
      this.decor.add(light);
    }
    // Stop player input until the first-person shot and line are finished.
    rig.setController(null);
    const p = player.position;
    const heading = Math.atan2(BRIDGE.x1 - p.x, BRIDGE.z - p.z);
    player.teleport(p.x, p.z, heading);
    this.eye = p.clone().add(new THREE.Vector3(0, 1.65, 0));
    this.forward = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
    rig.transitionTo({ position: this.eye.clone().addScaledVector(this.forward, -3.4).add(new THREE.Vector3(0, .65, 0)),
      lookAt: this.eye.clone().addScaledVector(this.forward, 2), duration: 1.05 });
  }

  update(dt) {
    const { player, cameraRig: rig } = this.village;
    this.stars.position.copy(rig.camera.position);
    this.elapsed += dt;
    if (this.phase === 'behind' && this.elapsed >= 1.1) {
      this.phase = 'lookUp';
      this.elapsed = 0;
      rig.transitionTo({ position: this.eye, lookAt: this.eye.clone().addScaledVector(this.forward, 4).add(new THREE.Vector3(0, 8, 0)), fov: 64, duration: 1.2 });
    } else if (this.phase === 'lookUp') {
      if (this.elapsed > .65) player.object.visible = false;
      if (this.elapsed >= 1.25) this.speak();
    } else if (this.phase === 'line' && this.elapsed >= 45) {
      this.finishLine();
    } else if (this.phase === 'walkToBridge') {
      const p = player.position;
      if (Math.abs(p.x - BRIDGE.x1) <= 2.2 && Math.abs(p.z - BRIDGE.z) <= BRIDGE.halfW) this.startBridge();
    } else if (this.phase === 'bridge' && this.elapsed >= 1.15) {
      this.walk(dt);
    }
  }

  speak() {
    this.phase = 'line';
    this.elapsed = 0;
    const audio = this.voice;
    if (!audio) { this.finishLine(); return; }
    const done = () => { if (this.phase === 'line') this.finishLine(); };
    audio.onended = audio.onerror = done;
    audio.onplaying = () => this.music.fadeTo(.15, 180);
    audio.play().catch(done);
  }

  clearLine() {
    if (this.voice) {
      this.voice.onended = this.voice.onerror = this.voice.onplaying = null;
      this.voice.pause();
      this.voice = null;
    }
    this.music.fadeTo(.30, 450);
  }

  finishLine() {
    this.clearLine();
    const { player, cameraRig: rig } = this.village;
    player.object.visible = true;
    rig.setFov(this.fov);
    rig.setController(this.controller);
    this.phase = 'walkToBridge';
    this.quest._setLocked(false);
  }

  startBridge() {
    this.phase = 'bridge';
    this.elapsed = 0;
    this.quest._setLocked(true);
    const { cameraRig: rig, player } = this.village;
    this.samen = this.village.firstQuest?.samen;
    if (!this.samen) {
      this.samen = new Samen();
      this.ownsSamen = true;
      this.village.scene.add(this.samen.root);
    }
    this.samen.setPosition(BRIDGE.x1 - .8, BRIDGE.z, -Math.PI / 2);
    this.route = [[BRIDGE.x1, BRIDGE.z], [BRIDGE.x0 + 1, BRIDGE.z]];
    this.target = new THREE.Vector3(player.position.x, player.position.y + 1.2, player.position.z);
    const x = BRIDGE.x1 + 5, z = BRIDGE.z + 3.8;
    rig.setController(null);
    rig.transitionTo({ position: new THREE.Vector3(x, groundHeight(x, z) + 3, z), lookAt: this.target, duration: 1.1 });
    this.quest.hud.setObjective('آرن به خانهٔ سامن برمی‌گردد.');
  }

  walk(dt) {
    const { player, cameraRig: rig } = this.village;
    const p = player.position;
    const [x, z] = this.route[0];
    const dx = x - p.x, dz = z - p.z, distance = Math.hypot(dx, dz);
    const step = Math.min(distance, 3.35 * dt);
    if (distance > .001) player.teleport(p.x + dx * step / distance, p.z + dz * step / distance, Math.atan2(dx, dz));
    player.model.animate(dt, 3.35, 0);
    if (this.route.length === 1) this.samen.setPosition(Math.max(BRIDGE.x0 - .5, p.x - 1.5), BRIDGE.z, -Math.PI / 2);
    rig.lookAt(this.target.set(p.x, p.y + 1.15, p.z));
    if (distance - step > .001) return;
    this.route.shift();
    if (!this.route.length) {
      this.phase = 'ending';
      player.model.animate(dt, 0, 0);
      this.quest.hud.setObjective('');
      const position = rig.camera.position.clone();
      rig.transitionTo({ position, lookAt: position.clone().add(new THREE.Vector3(-10, 22, -3)), duration: 2.6 });
      window.removeEventListener('pointerdown', this.startMusic);
      this.music.fadeTo(0, 4100);
      this.ending = new PartOneEnding(() => this.music.pause());
    }
  }

  dispose() {
    this.ending?.dispose();
    if (this.ownsSamen) {
      this.samen.root.removeFromParent();
      this.samen.dispose();
    }
    this.clearLine();
    window.removeEventListener('pointerdown', this.startMusic);
    this.music.dispose();
    backgroundMusic.resumeAfterRiddle();
    this.decor.removeFromParent();
    this.stars.geometry.dispose();
    this.stars.material.dispose();
  }
}
