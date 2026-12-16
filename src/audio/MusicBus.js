/*
 * موزیک پس‌زمینه از مسیر Web Audio پخش می‌شود، نه با صفت volume المان صوتی.
 *
 * دلیل: Safari روی iPhone و iPad مقدار `HTMLAudioElement.volume` را نادیده می‌گیرد و همیشه با صدای کامل پخش
 * می‌کند. پس هر بار که موزیک «کم» می‌شد، روی گوشی هیچ تغییری شنیده نمی‌شد. با GainNode همان عدد روی هر
 * مرورگری (و روی همان گوشی) واقعاً اثر می‌گذارد.
 *
 * اگر مرورگر Web Audio نداشته باشد، به همان `element.volume` برمی‌گردد تا بازی بی‌صدا نماند.
 */
let context = null;
let unlockBound = false;

export function audioContext() {
  if (context) return context;

  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;

  try {
    context = new Ctor();
  } catch (_) {
    context = null;
    return null;
  }

  if (!unlockBound) {
    unlockBound = true;

    // مرورگرها (به‌ویژه iOS) تا اولین لمس اجازهٔ پخش نمی‌دهند.
    const unlock = () => {
      if (context && context.state !== 'running') {
        context.resume().catch(() => {});
      }
    };

    for (const type of ['pointerdown', 'touchend', 'keydown']) {
      document.addEventListener(type, unlock, true);
    }
  }

  return context;
}

/**
 * یک قطعهٔ موزیک با سطح صدای واقعی روی همهٔ مرورگرها.
 *
 * همان نام‌های HTMLAudioElement (volume / paused / currentTime / duration / loop / play / pause) را دارد،
 * پس کدی که قبلاً با `new Audio(...)` کار می‌کرد بدون تغییر با این کلاس هم کار می‌کند.
 */
export class MusicTrack {
  constructor(url, { loop = true } = {}) {
    this.url = url;
    this.element = new Audio(url);
    this.element.loop = loop;
    this.element.preload = 'auto';

    this.gain = null;
    this.level = 0;
    this._frame = 0;

    const ctx = audioContext();

    if (ctx) {
      try {
        const source = ctx.createMediaElementSource(this.element);

        this.gain = ctx.createGain();
        this.gain.gain.value = 0;

        source.connect(this.gain);
        this.gain.connect(ctx.destination);
      } catch (_) {
        this.gain = null; // همان element.volume به‌عنوان نقشهٔ دوم
      }
    }
  }

  get preload() {
    return 'auto';
  }

  set preload(_value) {
    /* المان از قبل با preload=auto ساخته شده است */
  }

  get loop() {
    return this.element.loop;
  }

  set loop(value) {
    this.element.loop = Boolean(value);
  }

  get paused() {
    return this.element.paused;
  }

  get currentTime() {
    return this.element.currentTime;
  }

  set currentTime(value) {
    try {
      this.element.currentTime = value;
    } catch (_) {
      /* بعضی مرورگرها قبل از آماده‌شدن متادیتا اجازهٔ seek نمی‌دهند */
    }
  }

  get duration() {
    return this.element.duration;
  }

  /** ۰ تا ۱؛ روی Web Audio به gain می‌رود، وگرنه به volume المان. */
  get volume() {
    return this.level;
  }

  set volume(value) {
    this._cancelFade();
    this._applyLevel(value);
  }

  /** نرم‌کردن صدا؛ Promise در پایان fade حل می‌شود. */
  fadeTo(target, duration = 600) {
    const safeTarget = Math.max(0, Math.min(1, Number(target) || 0));
    const start = this.level;
    const safeDuration = Math.max(1, duration);

    this._cancelFade();

    if (Math.abs(safeTarget - start) < 0.0005) {
      this._applyLevel(safeTarget);
      return Promise.resolve();
    }

    const startedAt = performance.now();

    return new Promise((resolve) => {
      const step = (now) => {
        const progress = Math.min(1, (now - startedAt) / safeDuration);
        const eased = progress * progress * (3 - 2 * progress);

        this._applyLevel(start + (safeTarget - start) * eased);

        if (progress < 1) {
          this._frame = requestAnimationFrame(step);
        } else {
          this._frame = 0;
          resolve();
        }
      };

      this._frame = requestAnimationFrame(step);
    });
  }

  async play() {
    const ctx = audioContext();

    if (ctx && ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch (_) {}
    }

    return this.element.play();
  }

  pause() {
    this._cancelFade();
    this.element.pause();
  }

  stop() {
    this.pause();

    try {
      this.element.currentTime = 0;
    } catch (_) {}
  }

  dispose() {
    this.stop();

    if (this.gain) {
      try {
        this.gain.disconnect();
      } catch (_) {}
      this.gain = null;
    }

    this.element = null;
  }

  _cancelFade() {
    if (this._frame) cancelAnimationFrame(this._frame);
    this._frame = 0;
  }

  /** The one place that actually sets the sound: a gain node when Web Audio is available, else element.volume. */
  _applyLevel(value) {
    const target = Math.max(0, Math.min(1, Number(value) || 0));

    this.level = target;

    if (this.gain) {
      this.gain.gain.value = target;
      this.element.volume = 1; // full element, the gain does the work — the iOS-safe path
    } else if (this.element) {
      this.element.volume = target;
    }
  }
}
