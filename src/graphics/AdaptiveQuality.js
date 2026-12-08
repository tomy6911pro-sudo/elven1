import { System } from '../core/System.js';

// Dynamic resolution only, and only when needed: drops the render scale when the average frame time stays
// slow, and restores it step by step after a long stretch of headroom. Everything else stays at preset quality.
// Note: a display locked to 30 Hz looks "slow" to any frame-time probe; the floor (minScale) bounds the loss.
export class AdaptiveQuality extends System {
  constructor(renderer, settings) {
    super('adaptiveQuality', 1000);
    this.renderer = renderer; this.settings = settings;
    this.scale = 1;
    this._acc = 0; this._frames = 0; this._good = 0; this._cooldown = 0; this._warmup = 4;
    this.windowSeconds = 2; this.slowMs = 1000 / 48; this.fastMs = 1000 / 57;
  }

  update(dt) {
    const cfg = this.settings.values.adaptive;
    if (!cfg.enabled) { if (this.scale !== 1) this._apply(1); return; }
    if (this._warmup > 0) { this._warmup -= dt; return; } // ignore shader-compile / first-frame hitches
    if (this._cooldown > 0) this._cooldown -= dt;
    this._acc += dt; this._frames++;
    if (this._acc < this.windowSeconds) return;

    const avgMs = (this._acc / this._frames) * 1000;
    this._acc = 0; this._frames = 0;
    if (avgMs > this.slowMs) {
      this._good = 0;
      if (this._cooldown <= 0 && this.scale > cfg.minScale) { this._apply(Math.max(cfg.minScale, this.scale - 0.1)); this._cooldown = 2; }
    } else if (avgMs < this.fastMs) {
      this._good += this.windowSeconds;
      if (this._good >= 10 && this._cooldown <= 0 && this.scale < 1) { this._apply(Math.min(1, this.scale + 0.05)); this._good = 0; this._cooldown = 4; }
    } else this._good = 0;
  }

  _apply(scale) { this.scale = scale; this.renderer.setResolutionScale(scale); }
  dispose() { this.renderer.setResolutionScale(1); super.dispose(); }
}
