import { System } from '../core/System.js';

const ORDER = ['high', 'medium', 'low'];

/**
 * Guards against long-run slowdowns (thermal throttling, weak GPUs). AdaptiveQuality already lowers the render
 * resolution; if it is pinned at its floor and the frame rate STILL stays low for a long stretch, this steps the
 * whole preset down one level (shadows, density, pixel ratio). It never goes back up on its own and acts at most twice.
 */
export class PerformanceGovernor extends System {
  constructor({ lowFps = 40, seconds = 14, maxSteps = 2 } = {}) {
    super('performanceGovernor', 1100);
    this.lowFps = lowFps; this.seconds = seconds; this.maxSteps = maxSteps; this._slow = 0; this._steps = 0; this._warm = 8;
  }

  update(dt) {
    const e = this.engine, stats = e.loop?.stats;
    if (!stats || !e.adaptive || this._steps >= this.maxSteps) return;
    if (this._warm > 0) { this._warm -= dt; return; }
    const pinned = e.adaptive.scale <= e.settings.values.adaptive.minScale + 0.001;
    if (pinned && stats.fps > 0 && stats.fps < this.lowFps) this._slow += dt; else this._slow = Math.max(0, this._slow - dt * 2);
    if (this._slow < this.seconds) return;
    const i = ORDER.indexOf(e.settings.presetName);
    if (i < 0 || i >= ORDER.length - 1) { this._steps = this.maxSteps; return; }
    console.warn(`[PerformanceGovernor] sustained ${stats.fps.toFixed(0)} fps at minimum resolution -> preset ${ORDER[i + 1]}`);
    e.adaptive.scale = 1; e.settings.setPreset(ORDER[i + 1]);
    this._steps++; this._slow = 0; this._warm = 8;
  }
}
