import * as THREE from 'three';
import { BRIDGE, deckY, groundHeight, riverX } from '../world/village/VillageMap.js';
import { getDuckedMusicVolume, getMusicVolume } from '../audio/MusicLevel.js';
import { MusicTrack } from '../audio/MusicBus.js';

const sleep = (milliseconds) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

const clamp01 = (value) => Math.max(0, Math.min(1, value));

/**
 * Opening cinematic shown after the narrator page.
 *
 * Responsibilities:
 * - Disables player input.
 * - Places Aren on the wooden bridge.
 * - Plays three real-time views of the village.
 * - Shows Aren and plays his introduction.
 * - Returns smoothly to the normal third-person camera.
 *
 * It does not own the world, player or camera. It only coordinates them.
 */
export class IntroCinematic {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.engine = scene.engine;
    this.cameraRig = scene.cameraRig;
    this.player = scene.player;

    this.musicPath =
      options.musicPath || 'assets/audio/intro-music.mp3';

    this.dialoguePath =
      options.dialoguePath || 'assets/audio/aren-intro.mp3';

    /*
     * Surface level comes from the one music level of the game (src/audio/MusicLevel.js), the same value the
     * narrator page and the village use, so the slider in the menu governs this cinematic too.
     */
    this.musicVolume = options.musicVolume;

    /*
     * While Aren speaks the music drops by this factor, as it does for Samen and Mahtab
     * (src/audio/BackgroundMusic.js), so the voices stay above the music.
     */
    this.duckFactor = options.duckFactor ?? 0.15;

    this.active = false;
    this.finished = false;
    this.disposed = false;

    this.music = null;
    this.dialogue = null;

    this._runId = 0;
    this._timeouts = new Set();
    this._fadeFrames = new Set();

    this._previousPlayerVisibility = true;
    this._previousFov = this.cameraRig.camera.fov;

    this._zeroStick = Object.freeze({
      x: 0,
      y: 0,
      mag: 0
    });
  }

  get zeroStick() {
    return this._zeroStick;
  }

  /**
   * Starts the sequence once. Repeated calls are ignored.
   */
  async start() {
    if (this.active || this.finished || this.disposed) return false;

    this.active = true;
    const runId = ++this._runId;

    this._disableControls();
    this._preparePlayer();
    this._prepareAudio();

    try {
      await this._playMusic();

      if (!this._isCurrent(runId)) return false;

      await this._showVillageViews(runId);

      if (!this._isCurrent(runId)) return false;

      await this._showAren(runId);

      if (!this._isCurrent(runId)) return false;

      await this._playArenDialogue(runId);

      if (!this._isCurrent(runId)) return false;

      await this._returnControlToPlayer(runId);

      if (!this._isCurrent(runId)) return false;

      this.finished = true;
      this.active = false;

      window.dispatchEvent(
        new CustomEvent('elven:intro-cinematic-complete')
      );

      return true;
    } catch (error) {
      console.warn(
        '[ELVEN] Intro cinematic ended through its safety fallback:',
        error
      );

      if (!this.disposed) {
        await this._forceGameplayState();
      }

      return false;
    }
  }

  /**
   * Runs every frame while the cinematic is active.
   * Keeps Aren alive with his existing idle animation.
   */
  update(dt) {
    if (!this.active || this.disposed) return;

    this.player.model.animate(dt, 0, 0);
    this.player.speed = 0;
    this.player.vel.set(0, 0);
  }

  _isCurrent(runId) {
    return (
      !this.disposed &&
      this.active &&
      runId === this._runId
    );
  }

  _disableControls() {
    const controls = this.scene.controls;

    controls?.releaseAll();

    if (controls?.root) {
      controls.root.hidden = true;
      controls.root.style.pointerEvents = 'none';
      controls.root.setAttribute('aria-hidden', 'true');
    }

    this.cameraRig.setController(null);
  }

  _enableControls() {
    const controls = this.scene.controls;

    controls?.releaseAll();

    if (controls?.root) {
      controls.root.hidden = false;
      controls.root.style.pointerEvents = '';
      controls.root.setAttribute('aria-hidden', 'false');
    }
  }

  _preparePlayer() {
    this._previousPlayerVisibility = this.player.object.visible;
    this._previousFov = this.cameraRig.camera.fov;

    const playerX = BRIDGE.cx;
    const playerZ = BRIDGE.z;

    /*
     * Heading 0 points Aren along the bridge rail direction, so he appears
     * to be looking toward the river and valley rather than straight at
     * the camera.
     */
    this.player.teleport(playerX, playerZ, 0);
    this.player.object.visible = false;
    this.player.vel.set(0, 0);
    this.player.speed = 0;
  }

  _prepareAudio() {
    /*
     * The music goes through MusicTrack (src/audio/MusicBus.js) because iOS Safari ignores
     * HTMLAudioElement.volume: with a plain Audio element the cinematic music played at full level whatever
     * the menu said. The spoken dialogue stays a plain Audio, at full volume, as it should be.
     */
    this.music = new MusicTrack(this.musicPath, { loop: true });
    this.dialogue = new Audio(this.dialoguePath);

    this.dialogue.preload = 'auto';
    this.music.volume = 0;

    this.dialogue.loop = false;
    this.dialogue.volume = 1;
  }

  async _playMusic() {
    if (!this.music) return;

    try {
      await this.music.play();
      this._fadeVolume(this.music, this._surfaceVolume(), 2200);
    } catch (error) {
      /*
       * Missing or blocked background music must never stop the cinematic.
       */
      console.warn(
        `[ELVEN] Could not play ${this.musicPath}`,
        error
      );
    }
  }

  /** The music level chosen in the menu; options.musicVolume overrides it for a one-off cinematic. */
  _surfaceVolume() {
    return Number.isFinite(this.musicVolume)
      ? this.musicVolume
      : getMusicVolume();
  }

  async _showVillageViews(runId) {
    const houseView = {
      position: new THREE.Vector3(-25, 8.5, 7),
      lookAt: new THREE.Vector3(-14.5, 3.1, -4),
      fov: 48,
      duration: 3.4
    };

    const riverZ = -10;
    const riverCenter = riverX(riverZ);

    const riverView = {
      position: new THREE.Vector3(
        riverCenter - 11,
        5.2,
        riverZ + 12
      ),
      lookAt: new THREE.Vector3(
        riverCenter,
        0.3,
        riverZ - 5
      ),
      fov: 51,
      duration: 3.6
    };

    const bridgeView = {
      position: new THREE.Vector3(
        BRIDGE.cx - 15,
        deckY(BRIDGE.cx) + 6.5,
        BRIDGE.z + 12
      ),
      lookAt: new THREE.Vector3(
        BRIDGE.cx,
        deckY(BRIDGE.cx) + 0.8,
        BRIDGE.z
      ),
      fov: 47,
      duration: 3.8
    };

    this.cameraRig.moveTo(houseView.position, {
      immediate: true
    });

    this.cameraRig.lookAt(houseView.lookAt, {
      immediate: true
    });

    this.cameraRig.setFov(houseView.fov, {
      immediate: true
    });

    await this._wait(850);

    if (!this._isCurrent(runId)) return;

    await this.cameraRig.transitionTo({
      position: new THREE.Vector3(-20, 7.4, -1),
      lookAt: new THREE.Vector3(-14.5, 2.7, -4),
      fov: houseView.fov,
      duration: houseView.duration
    });

    if (!this._isCurrent(runId)) return;

    await this.cameraRig.transitionTo({
      position: riverView.position,
      lookAt: riverView.lookAt,
      fov: riverView.fov,
      duration: riverView.duration
    });

    if (!this._isCurrent(runId)) return;

    await this.cameraRig.transitionTo({
      position: bridgeView.position,
      lookAt: bridgeView.lookAt,
      fov: bridgeView.fov,
      duration: bridgeView.duration
    });

    if (!this._isCurrent(runId)) return;

    await this._wait(900);
  }

  async _showAren(runId) {
    if (!this._isCurrent(runId)) return;

    this.player.object.visible = true;

    const playerY = groundHeight(BRIDGE.cx, BRIDGE.z);

    const revealPosition = new THREE.Vector3(
      BRIDGE.cx - 7.6,
      playerY + 3.35,
      BRIDGE.z + 6.4
    );

    const revealLook = new THREE.Vector3(
      BRIDGE.cx,
      playerY + 1.3,
      BRIDGE.z
    );

    await this.cameraRig.transitionTo({
      position: revealPosition,
      lookAt: revealLook,
      fov: 43,
      duration: 3.2
    });

    if (!this._isCurrent(runId)) return;

    await this._wait(700);
  }

  async _playArenDialogue(runId) {
    if (!this.dialogue || !this._isCurrent(runId)) return;

    /*
     * The music drops while Aren speaks so his voice is heard above it; the town's own music
     * (src/audio/BackgroundMusic.js) does the same for Samen and Mahtab.
     */
    if (this.music && !this.music.paused) {
      this._fadeVolume(
        this.music,
        Number.isFinite(this.musicVolume) ? this._surfaceVolume() * this.duckFactor : getDuckedMusicVolume(),
        900
      );
    }

    const playerY = groundHeight(BRIDGE.cx, BRIDGE.z);

    const dialogueCamera = new THREE.Vector3(
      BRIDGE.cx - 6.1,
      playerY + 2.8,
      BRIDGE.z + 4.5
    );

    const dialogueLook = new THREE.Vector3(
      BRIDGE.cx,
      playerY + 1.45,
      BRIDGE.z + 0.15
    );

    await this.cameraRig.transitionTo({
      position: dialogueCamera,
      lookAt: dialogueLook,
      fov: 40,
      duration: 1.8
    });

    if (!this._isCurrent(runId)) return;

    await this._playMediaToEnd(
      this.dialogue,
      45000,
      'Aren introduction'
    );

    if (!this._isCurrent(runId)) return;

    await this._wait(650);
  }

  async _returnControlToPlayer(runId) {
    if (!this._isCurrent(runId)) return;

    /*
     * Let the normal third-person controller calculate its target first,
     * without attaching it to the rig during the transition.
     */
    this.scene.tpc.input = this.scene.controls;
    this.scene.tpc.update(0.016, this.cameraRig);

    const gameplayPosition = this.cameraRig.position.clone();
    const gameplayLook = this.cameraRig.lookTarget.clone();

    await this.cameraRig.transitionTo({
      position: gameplayPosition,
      lookAt: gameplayLook,
      fov: this.engine.config.camera.fov,
      duration: 2.8
    });

    if (!this._isCurrent(runId)) return;

    this.cameraRig.setController(this.scene.tpc);
    this.scene.tpc.input = this.scene.controls;

    this._enableControls();

    if (this.music && !this.music.paused) {
      await this._fadeVolume(this.music, 0, 1800);
      this._stopAudio(this.music);
    }
  }

  async _forceGameplayState() {
    this._runId += 1;
    this.active = false;
    this.finished = true;

    this._clearTimers();
    this._cancelFades();

    this._stopAudio(this.dialogue);
    this._stopAudio(this.music);

    this.player.object.visible = true;
    this.player.vel.set(0, 0);
    this.player.speed = 0;

    this.scene.tpc.input = this.scene.controls;
    this.cameraRig.setController(this.scene.tpc);
    this.scene.tpc.update(0.016, this.cameraRig);

    this.cameraRig.moveTo(this.cameraRig.position, {
      immediate: true
    });

    this.cameraRig.lookAt(this.cameraRig.lookTarget, {
      immediate: true
    });

    this.cameraRig.setFov(this.engine.config.camera.fov, {
      immediate: true
    });

    this._enableControls();
  }

  _playMediaToEnd(media, fallbackMilliseconds, label) {
    return new Promise(async (resolve) => {
      let settled = false;
      let safetyTimer = 0;

      const finish = () => {
        if (settled) return;
        settled = true;

        media.removeEventListener('ended', finish);
        media.removeEventListener('error', onError);

        if (safetyTimer) {
          window.clearTimeout(safetyTimer);
          this._timeouts.delete(safetyTimer);
        }

        resolve();
      };

      const onError = (event) => {
        console.warn(
          `[ELVEN] ${label} audio could not be loaded or played.`,
          event
        );
        finish();
      };

      media.addEventListener('ended', finish, {
        once: true
      });

      media.addEventListener('error', onError, {
        once: true
      });

      try {
        await media.play();

        /*
         * The duration comes from the actual audio. A safety margin prevents
         * a malformed media event from locking the game indefinitely.
         */
        const durationMilliseconds =
          Number.isFinite(media.duration) && media.duration > 0
            ? media.duration * 1000 + 2500
            : fallbackMilliseconds;

        safetyTimer = window.setTimeout(
          finish,
          durationMilliseconds
        );

        this._timeouts.add(safetyTimer);
      } catch (error) {
        console.warn(
          `[ELVEN] ${label} playback was rejected.`,
          error
        );
        finish();
      }
    });
  }

  _fadeVolume(media, targetVolume, duration) {
    if (!media) return Promise.resolve();

    const startVolume = media.volume;
    const safeTarget = clamp01(targetVolume);
    const safeDuration = Math.max(1, duration);
    const startedAt = performance.now();

    return new Promise((resolve) => {
      let frame = 0;

      const update = (now) => {
        if (this.disposed) {
          if (frame) this._fadeFrames.delete(frame);
          resolve();
          return;
        }

        const progress = clamp01(
          (now - startedAt) / safeDuration
        );

        /*
         * Smoothstep keeps volume changes softer at their beginning and end.
         */
        const eased =
          progress * progress * (3 - 2 * progress);

        media.volume =
          startVolume +
          (safeTarget - startVolume) * eased;

        if (progress < 1) {
          if (frame) this._fadeFrames.delete(frame);
          frame = requestAnimationFrame(update);
          this._fadeFrames.add(frame);
          return;
        }

        if (frame) this._fadeFrames.delete(frame);
        media.volume = safeTarget;
        resolve();
      };

      frame = requestAnimationFrame(update);
      this._fadeFrames.add(frame);
    });
  }

  _wait(milliseconds) {
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        this._timeouts.delete(timer);
        resolve();
      }, milliseconds);

      this._timeouts.add(timer);
    });
  }

  _clearTimers() {
    for (const timer of this._timeouts) {
      window.clearTimeout(timer);
    }

    this._timeouts.clear();
  }

  _cancelFades() {
    for (const frame of this._fadeFrames) {
      cancelAnimationFrame(frame);
    }

    this._fadeFrames.clear();
  }

  _stopAudio(media) {
    if (!media) return;

    media.pause();

    try {
      media.currentTime = 0;
    } catch (_) {
      /*
       * Some browsers do not permit seeking before metadata is available.
       */
    }
  }

  dispose() {
    if (this.disposed) return;

    this.disposed = true;
    this.active = false;
    this._runId += 1;

    this._clearTimers();
    this._cancelFades();

    this._stopAudio(this.dialogue);
    this._stopAudio(this.music);

    this.dialogue = null;
    this.music = null;
  }
}