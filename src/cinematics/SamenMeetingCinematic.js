import * as THREE from 'three';
import { backgroundMusic } from '../audio/BackgroundMusic.js';

const clamp01 = (value) => Math.max(0, Math.min(1, value));

export class SamenMeetingCinematic {
  constructor(scene, {
    samen,
    tray,
    homeDoor,
    audio = {}
  }) {
    this.scene = scene;
    this.engine = scene.engine;
    this.cameraRig = scene.cameraRig;
    this.player = scene.player;
    this.samen = samen;
    this.tray = tray;
    this.homeDoor = homeDoor;

    this.audioPaths = {
      aren: audio.aren || 'assets/audio/aren_meets_samen.mp3',
      samen: audio.samen || 'assets/audio/samen_food_request.mp3',
      accept: audio.accept || 'assets/audio/aren_accepts_delivery.mp3'
    };

    this.active = false;
    this.finished = false;
    this.disposed = false;

    this._runId = 0;
    this._audios = [];
    this._frames = new Set();
    this._timers = new Set();
    this._audioPrompt = null;
  }

  async start() {
    if (this.active || this.finished || this.disposed) return false;

    this.active = true;
    const runId = ++this._runId;

    this._disableControls();
    this._stopPlayer();

    try {
      this._faceEachOther();

      await this._moveCameraToMeeting(runId);
      if (!this._isCurrent(runId)) return false;

      await this._playLine(this.audioPaths.aren, 12000, 'Aren meets Samen');
      if (!this._isCurrent(runId)) return false;

      await this._playLine(this.audioPaths.samen, 14000, 'Samen food request');
      if (!this._isCurrent(runId)) return false;

      await this._playLine(this.audioPaths.accept, 12000, 'Aren accepts delivery');
      if (!this._isCurrent(runId)) return false;

      this.tray.attachToAren(this.player);

      await this._returnToGameplay(runId);
      if (!this._isCurrent(runId)) return false;

      this.finished = true;
      this.active = false;

      window.dispatchEvent(
        new CustomEvent('elven:samen-meeting-complete')
      );

      return true;
    } catch (error) {
      console.warn('[ELVEN] Samen meeting cinematic fallback:', error);
      await this.forceEnd();
      return false;
    }
  }

  update(dt) {
    if (!this.active) return;

    this._stopPlayer();
    this.player.model.animate(dt, 0, 0);
    this.samen.update(dt);
  }

  _isCurrent(runId) {
    return !this.disposed && this.active && this._runId === runId;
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

  _stopPlayer() {
    this.player.vel.set(0, 0);
    this.player.speed = 0;
  }

  _faceEachOther() {
    const px = this.player.position.x;
    const pz = this.player.position.z;
    const sx = this.samen.root.position.x;
    const sz = this.samen.root.position.z;

    this.player.heading = Math.atan2(sx - px, sz - pz);
    this.player.object.rotation.y = this.player.heading;

    this.samen.lookAt(px, pz);
  }

  async _moveCameraToMeeting(runId) {
    const px = this.player.position.x;
    const py = this.player.position.y;
    const pz = this.player.position.z;

    const sx = this.samen.root.position.x;
    const sz = this.samen.root.position.z;

    const mid = new THREE.Vector3(
      (px + sx) * 0.5,
      py + 1.25,
      (pz + sz) * 0.5
    );

    const side = new THREE.Vector3(pz - sz, 0, sx - px).normalize();

    const cameraPosition = mid.clone()
      .addScaledVector(side, 4.2)
      .add(new THREE.Vector3(0, 1.75, 2.4));

    const lookAt = mid.clone();
    lookAt.y += 0.35;

    await this.cameraRig.transitionTo({
      position: cameraPosition,
      lookAt,
      fov: 42,
      duration: 2.4
    });

    if (!this._isCurrent(runId)) return;

    await this._wait(450);
  }

  _playLine(path, fallbackMs, label) {
    return new Promise((resolve) => {
      const audio = new Audio(path);
      audio.preload = 'auto';
      audio.volume = 1;
      this._audios.push(audio);

      let finished = false;
      let ducked = false;
      let prompt = null;

      // موزیک فقط وقتی کم می‌شود که صدای کاراکتر واقعاً پخش شود
      const duckMusic = () => {
        if (ducked) return;
        ducked = true;
        backgroundMusic.duck();
      };

      const removePrompt = () => {
        prompt?.remove();
        if (this._audioPrompt === prompt) this._audioPrompt = null;
        prompt = null;
      };

      const finish = () => {
        if (finished) return;
        finished = true;
        audio.removeEventListener('ended', finish);
        audio.removeEventListener('error', onError);
        removePrompt();
        if (ducked) backgroundMusic.release();
        resolve();
      };

      const showRetry = (message) => {
        if (finished || prompt) return;
        console.warn(`[ELVEN] ${label} needs playback retry:`, message);

        prompt = document.createElement('div');
        prompt.style.cssText = [
          'position:fixed','left:50%','bottom: max(24px, env(safe-area-inset-bottom))',
          'transform:translateX(-50%)','z-index:20000','display:flex','flex-direction:column',
          'align-items:center','gap:12px','width:min(90vw,420px)','padding:16px 18px',
          'border:2px solid #d6a84f','border-radius:16px',
          'background:rgba(24,20,38,.96)','color:#fff','font: bold 15px Tahoma,sans-serif',
          'text-align:center','direction:rtl','box-shadow:0 8px 32px rgba(0,0,0,.45)'
        ].join(';');

        const text = document.createElement('div');
        text.textContent = 'برای پخش ادامه گفتگو، دکمه تلاش دوباره را لمس کن.';
        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;gap:10px;flex-wrap:wrap;justify-content:center';

        const retry = document.createElement('button');
        retry.type = 'button';
        retry.textContent = 'تلاش دوباره';
        retry.style.cssText = 'border:0;border-radius:10px;padding:11px 18px;background:#d6a84f;color:#241a0b;font-weight:bold;font-size:14px';
        retry.addEventListener('click', () => {
          try { audio.currentTime = 0; } catch (_) {}
          audio.load();
          attemptPlay();
        });

        const skip = document.createElement('button');
        skip.type = 'button';
        skip.textContent = 'ادامه بدون صدا';
        skip.style.cssText = 'border:1px solid #aaa;border-radius:10px;padding:11px 18px;background:transparent;color:#fff;font-weight:bold;font-size:14px';
        skip.addEventListener('click', finish);

        actions.append(retry, skip);
        prompt.append(text, actions);
        document.body.appendChild(prompt);
        this._audioPrompt = prompt;
      };

      const onError = () => showRetry(`audio error: ${path}`);
      const attemptPlay = () => {
        if (finished) return;
        let playResult;
        try {
          playResult = audio.play();
        } catch (error) {
          showRetry(error);
          return;
        }
        Promise.resolve(playResult)
          .then(() => {
            duckMusic();
            removePrompt();
          })
          .catch(showRetry);
      };

      audio.addEventListener('ended', finish, { once: true });
      audio.addEventListener('error', onError);
      attemptPlay();
    });
  }

  async _returnToGameplay(runId) {
    this.scene.tpc.input = this.scene.controls;
    this.scene.tpc.update(0.016, this.cameraRig);

    const gameplayPosition = this.cameraRig.position.clone();
    const gameplayLook = this.cameraRig.lookTarget.clone();

    await this.cameraRig.transitionTo({
      position: gameplayPosition,
      lookAt: gameplayLook,
      fov: this.engine.config.camera.fov,
      duration: 1.8
    });

    if (!this._isCurrent(runId)) return;

    this.cameraRig.setController(this.scene.tpc);
    this.scene.tpc.input = this.scene.controls;

    this._enableControls();
  }

  _wait(ms) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this._timers.delete(timer);
        resolve();
      }, ms);

      this._timers.add(timer);
    });
  }

  async forceEnd() {
    this._runId += 1;
    this.active = false;
    this.finished = true;

    this._clear();

    this._stopPlayer();

    this.scene.tpc.input = this.scene.controls;
    this.cameraRig.setController(this.scene.tpc);
    this.scene.tpc.update(0.016, this.cameraRig);

    this._enableControls();
  }

  _clear() {
    // سینماتیک بدون پایانِ گفتگو بسته شد: موزیک نباید در سطح کم‌شده بماند
    backgroundMusic.releaseAll();

    this._audioPrompt?.remove();
    this._audioPrompt = null;

    for (const timer of this._timers) clearTimeout(timer);
    this._timers.clear();

    for (const frame of this._frames) cancelAnimationFrame(frame);
    this._frames.clear();

    this._audios.forEach((audio) => {
      audio.pause();

      try {
        audio.currentTime = 0;
      } catch (_) {}
    });

    this._audios.length = 0;
  }

  dispose() {
    if (this.disposed) return;

    this.disposed = true;
    this.active = false;
    this._runId += 1;
    this._clear();
  }
}