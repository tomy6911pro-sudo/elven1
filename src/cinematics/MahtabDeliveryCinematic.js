import * as THREE from 'three';
import { backgroundMusic } from '../audio/BackgroundMusic.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/*
 * سینماتیک تحویل غذا به خانم مهتاب.
 * دوربین عقب می‌کشد، دیالوگ‌ها پخش می‌شوند، سپس پنل سؤال باز می‌شود.
 */
export class MahtabDeliveryCinematic {
  constructor(scene, { mahtab, tray, audio = {}, onAskQuestion = null }) {
    this.scene = scene;
    this.engine = scene.engine;
    this.cameraRig = scene.cameraRig;
    this.player = scene.player;
    this.mahtab = mahtab;
    this.tray = tray;
    this.onAskQuestion = onAskQuestion;

    this.audioPaths = {
      greeting: audio.greeting || 'assets/audio/mahtab_greeting.mp3',
      challenge: audio.challenge || 'assets/audio/mahtab_challenge_intro.mp3',
      question: audio.question || 'assets/audio/mahtab_question_intro.mp3',
      correct: audio.correct || 'assets/audio/mahtab_correct_answer.mp3'
    };

    this.active = false;
    this.finished = false;
    this.disposed = false;

    this._runId = 0;
    this._currentAudio = null;
    this._audios = [];
    this._timers = new Set();
    this._savedFov = null;
    this._audioPrompt = null;
  }

  async start() {
    if (this.active || this.finished || this.disposed) return false;

    this.active = true;
    const runId = ++this._runId;

    this._disableControls();
    this._stopPlayer();
    this._faceEachOther();

    try {
      await this._pullBackCamera(runId);
      if (!this._isCurrent(runId)) return false;

      this.mahtab.setState('talking');
      await this._playLine(this.audioPaths.greeting, 9000, 'Mahtab greeting', runId);
      if (!this._isCurrent(runId)) return false;
      await this._wait(400, runId);
      if (!this._isCurrent(runId)) return false;

      await this._playLine(this.audioPaths.challenge, 10000, 'Mahtab challenge', runId);
      if (!this._isCurrent(runId)) return false;
      await this._wait(400, runId);
      if (!this._isCurrent(runId)) return false;

      await this._playLine(this.audioPaths.question, 10000, 'Mahtab question', runId);
      if (!this._isCurrent(runId)) return false;
      await this._wait(300, runId);
      if (!this._isCurrent(runId)) return false;

      this.mahtab.setState('idle');

      const correct = await this._askQuestion(runId);
      if (!this._isCurrent(runId)) return false;

      if (correct) {
        this.mahtab.setState('talking');
        await this._playLine(this.audioPaths.correct, 9000, 'Mahtab correct answer', runId);
        if (!this._isCurrent(runId)) return false;

        this._handOverTray();
      }

      this.mahtab.setState('idle');

      await this._returnToGameplay(runId);
      if (!this._isCurrent(runId)) return false;

      this.finished = true;
      this.active = false;

      window.dispatchEvent(
        new CustomEvent('elven:mahtab-delivery-complete', {
          detail: { correct }
        })
      );

      return correct;
    } catch (error) {
      console.warn('[ELVEN] Mahtab delivery cinematic fallback:', error);
      await this.forceEnd();
      return false;
    }
  }

  _isCurrent(runId) {
    return this.active && !this.disposed && runId === this._runId;
  }

  _disableControls() {
    const controls = this.scene.controls;
    if (!controls) return;

    if (controls.root) {
      controls.root.hidden = true;
      controls.root.style.pointerEvents = 'none';
      controls.root.setAttribute('aria-hidden', 'true');
    }

    this.cameraRig.setController(null);
  }

  _enableControls() {
    const controls = this.scene.controls;
    if (!controls) return;

    if (typeof controls.releaseAll === 'function') {
      controls.releaseAll();
    }

    if (controls.root) {
      controls.root.hidden = false;
      controls.root.style.pointerEvents = '';
      controls.root.removeAttribute('aria-hidden');
    }
  }

  _stopPlayer() {
    const player = this.player;
    if (!player) return;

    if (player.velocity && typeof player.velocity.set === 'function') {
      player.velocity.set(0, 0, 0);
    }
    if (player.model && typeof player.model.animate === 'function') {
      player.model.animate(0.016, 0, 0);
    }
  }

  _faceEachOther() {
    const p = this.player.position;
    const m = this.mahtab.root.position;
    if (!p || !m) return;

    this.mahtab.lookAt(p.x, p.z);

    const playerObject = this.player.object;
    if (playerObject) {
      playerObject.rotation.y = Math.atan2(m.x - p.x, m.z - p.z);
    }
  }

  _pullBackCamera(runId) {
    const p = this.player.position;
    const m = this.mahtab.root.position;

    const mid = new THREE.Vector3(
      (p.x + m.x) * 0.5,
      Math.max(p.y, m.y) + 1.35,
      (p.z + m.z) * 0.5
    );

    const dx = m.x - p.x;
    const dz = m.z - p.z;
    const len = Math.hypot(dx, dz) || 1;

    const sideX = -dz / len;
    const sideZ = dx / len;

    const position = new THREE.Vector3(
      mid.x + sideX * 5.6 - (dx / len) * 1.4,
      mid.y + 2.9,
      mid.z + sideZ * 5.6 - (dz / len) * 1.4
    );

    const lookAt = new THREE.Vector3(mid.x, mid.y + 0.25, mid.z);

    this._savedFov = this.cameraRig.camera.fov;

    return this.cameraRig.transitionTo({
      position,
      lookAt,
      fov: 40,
      duration: 2.2
    });
  }

  _returnToGameplay(runId) {
    const p = this.player.position;
    const yaw = (this.scene.tpc && this.scene.tpc.yaw) || 0;

    const distance = 8.4;
    const height = 3.6;

    const position = new THREE.Vector3(
      p.x + Math.sin(yaw) * distance,
      p.y + height,
      p.z + Math.cos(yaw) * distance
    );

    const lookAt = new THREE.Vector3(p.x, p.y + 1.62, p.z);

    return this.cameraRig
      .transitionTo({
        position,
        lookAt,
        fov: this._savedFov || 55,
        duration: 1.8
      })
      .then(() => {
        if (!this._isCurrent(runId)) return;

        if (this.scene.tpc) {
          this.scene.tpc.input = this.scene.controls;
          this.cameraRig.setController(this.scene.tpc);
          this.scene.tpc.update(0.016, this.cameraRig);
        }
        this._enableControls();
      });
  }

  _askQuestion(runId) {
    return new Promise((resolve) => {
      if (!this.onAskQuestion) {
        resolve(false);
        return;
      }

      this.onAskQuestion((correct) => {
        if (!this._isCurrent(runId)) {
          resolve(false);
          return;
        }
        resolve(Boolean(correct));
      });
    });
  }

  _handOverTray() {
    if (!this.tray) return;
    if (this.tray.mesh) {
      this.tray.mesh.visible = false;
    }
    const hand = this.mahtab.armR || this.mahtab.root;
    if (hand && this.tray.root) {
      hand.add(this.tray.root);
      this.tray.root.position.set(0.02, -0.34, 0.16);
      this.tray.root.rotation.set(-1.1, 0.1, -0.04);
    }
  }

  _playLine(path, fallbackMs, label, runId) {
    return new Promise((resolve) => {
      if (this._currentAudio) {
        try {
          this._currentAudio.pause();
          this._currentAudio.currentTime = 0;
        } catch (_) {}
        this._currentAudio = null;
      }

      const audio = new Audio(path);
      audio.preload = 'auto';
      audio.volume = 1;
      this._currentAudio = audio;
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
        if (this._currentAudio === audio) this._currentAudio = null;
        if (ducked) backgroundMusic.release();
        resolve();
      };

      const showRetry = (reason) => {
        if (finished || prompt) return;
        console.warn(`[ELVEN] ${label} needs playback retry:`, reason);

        prompt = document.createElement('div');
        prompt.style.cssText = [
          'position:fixed','left:50%','bottom:max(24px,env(safe-area-inset-bottom))',
          'transform:translateX(-50%)','z-index:20000','display:flex','flex-direction:column',
          'align-items:center','gap:12px','width:min(90vw,420px)','padding:16px 18px',
          'border:2px solid #d6a84f','border-radius:16px',
          'background:rgba(24,20,38,.96)','color:#fff','font:bold 15px Tahoma,sans-serif',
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
        if (finished || !this._isCurrent(runId)) return;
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

  _wait(ms, runId) {
    return new Promise((resolve) => {
      const timer = window.setTimeout(resolve, ms);
      this._timers.add(timer);
    });
  }

  async forceEnd() {
    this._runId += 1;
    this.active = false;
    this.finished = true;

    this._clear();
    this._stopPlayer();

    if (this.scene.tpc) {
      this.scene.tpc.input = this.scene.controls;
      this.cameraRig.setController(this.scene.tpc);
      this.scene.tpc.update(0.016, this.cameraRig);
    }

    this._enableControls();
  }

  _clear() {
    // سینماتیک بدون پایانِ گفتگو بسته شد: موزیک نباید در سطح کم‌شده بماند
    backgroundMusic.releaseAll();

    this._audioPrompt?.remove();
    this._audioPrompt = null;

    for (const timer of this._timers) window.clearTimeout(timer);
    this._timers.clear();

    if (this._currentAudio) {
      try {
        this._currentAudio.pause();
        this._currentAudio.currentTime = 0;
      } catch (_) {}
      this._currentAudio = null;
    }

    this._audios.forEach((audio) => {
      try {
        audio.pause();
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
