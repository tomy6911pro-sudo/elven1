// requestAnimationFrame loop with clamped delta time, frame statistics and error containment.
export class GameLoop {
  constructor({ update, render, onFatal, maxDelta = 0.1, maxConsecutiveErrors = 3 }) {
    this.update = update; this.render = render; this.onFatal = onFatal;
    this.maxDelta = maxDelta; this.maxConsecutiveErrors = maxConsecutiveErrors;
    this.running = false; this.paused = false;
    this.elapsed = 0; this.frame = 0;
    this.stats = { fps: 0, frameMs: 0, maxMs: 0 };
    this._id = 0; this._last = 0; this._errors = 0;
    this._winT = 0; this._winN = 0; this._winMax = 0;
    this._tick = this._tick.bind(this); // bound once: no per-frame closures
  }
  start() {
    if (this.running) return;
    this.running = true; this.paused = false;
    this._last = performance.now();
    this._id = requestAnimationFrame(this._tick);
  }
  stop() { this.running = false; cancelAnimationFrame(this._id); }
  pause() { this.paused = true; }
  resume() { this.paused = false; this._last = performance.now(); }

  _tick(now) {
    if (!this.running) return;
    this._id = requestAnimationFrame(this._tick); // schedule first so one bad frame cannot kill the loop
    const raw = Math.max(0, (now - this._last) / 1000);
    this._last = now;
    if (this.paused) return;

    this._winT += raw; this._winN++; if (raw > this._winMax) this._winMax = raw;
    if (this._winT >= 0.5) {
      this.stats.fps = this._winN / this._winT;
      this.stats.frameMs = (this._winT / this._winN) * 1000;
      this.stats.maxMs = this._winMax * 1000;
      this._winT = 0; this._winN = 0; this._winMax = 0;
    }

    const dt = Math.min(raw, this.maxDelta); // tab switches / hitches never produce giant steps
    this.elapsed += dt; this.frame++;
    try {
      this.update(dt, this.elapsed);
      this.render(dt);
      this._errors = 0;
    } catch (err) {
      console.error('[GameLoop] frame failed', err);
      if (++this._errors >= this.maxConsecutiveErrors) { this.stop(); this.onFatal(err); }
    }
  }
}
