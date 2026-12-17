import * as THREE from 'three';
import { BRIDGE, groundHeight, nearestPathPoint } from '../world/village/VillageMap.js';
import { backgroundMusic } from '../audio/BackgroundMusic.js';

const LINE = 'اوه خدای من، شب شده! حتماً سامن نگرانم شده. باید زودتر برگردم.';

export class NightReturn {
  constructor(village, quest) {
    this.village = village;
    this.quest = quest;
    const { scene, atmosphere, player, cameraRig: rig } = village;
    this.controller = rig.controller;
    this.fov = rig.targetFov;
    this.phase = 'behind';
    this.elapsed = 0;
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
    } else if (this.phase === 'line' && (this.elapsed >= 12 || (this.elapsed >= 4.5 && !this.speech))) {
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
    const caption = this.caption = document.createElement('div');
    caption.className = 'elven-night-caption';
    caption.dir = 'rtl';
    caption.setAttribute('role', 'status');
    caption.textContent = `آرن: ${LINE}`;
    document.body.append(caption);
    const synth = globalThis.speechSynthesis;
    const voice = synth?.getVoices().find(v => /^fa(?:-|$)/i.test(v.lang));
    if (!voice || !globalThis.SpeechSynthesisUtterance) return;
    const speech = this.speech = new SpeechSynthesisUtterance(LINE);
    speech.voice = voice;
    speech.lang = 'fa-IR';
    speech.onend = speech.onerror = () => { this.speech = null; };
    backgroundMusic.duck(180);
    this.ducked = true;
    synth.speak(speech);
  }

  clearLine() {
    this.caption?.remove();
    if (this.speech) globalThis.speechSynthesis?.cancel();
    this.speech = null;
    if (this.ducked) backgroundMusic.release(450);
    this.ducked = false;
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
    const { cameraRig: rig, houseDoors, player } = this.village;
    const home = houseDoors?.find(d => d.id === 'B' || d.houseId === 'B');
    const road = home && nearestPathPoint(home.x, home.z);
    this.route = [[BRIDGE.x1, BRIDGE.z], [BRIDGE.x0 - .3, BRIDGE.z], [20, 16], [10, 21], [2, 29]];
    if (home && road) this.route.push([road[0], road[1]], [home.x, home.z]);
    else this.route.push([-5, 42]);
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
    rig.lookAt(this.target.set(p.x, p.y + 1.15, p.z));
    if (distance - step > .001) return;
    this.route.shift();
    if (!this.route.length) {
      this.phase = 'home';
      player.model.animate(dt, 0, 0);
      this.quest.hud.setObjective('آرن به خانهٔ سامن رسید.');
    }
  }

  dispose() {
    this.clearLine();
    this.decor.removeFromParent();
    this.stars.geometry.dispose();
    this.stars.material.dispose();
  }
}
