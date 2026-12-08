import { Fullscreen } from '../core/Fullscreen.js';
import { QUALITY_PRESETS } from '../graphics/GraphicsSettings.js';

// Developer-only overlay. It is not even created unless debug mode is on (?debug=1, remembered; ?debug=0 clears).
// Backquote (`) shows/hides it. Text refreshes at 4 Hz so it costs almost nothing.
export class DebugPanel {
  constructor(engine) {
    this.engine = engine;
    this.errors = 0; this.lastError = '';
    this._t = 0;

    this.el = document.createElement('div');
    this.el.className = 'debug-panel';
    this.pre = document.createElement('pre');
    const row = document.createElement('div');
    row.className = 'dbg-row';
    this.presetButtons = new Map();
    for (const name of Object.keys(QUALITY_PRESETS)) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = name;
      b.addEventListener('click', () => engine.settings.setPreset(name));
      row.append(b); this.presetButtons.set(name, b);
    }
    const fs = document.createElement('button');
    fs.type = 'button'; fs.textContent = 'fullscreen';
    fs.addEventListener('click', () => Fullscreen.toggle().catch((e) => console.warn('[Debug] fullscreen failed', e)));
    if (!Fullscreen.isSupported()) fs.disabled = true;
    row.append(fs);
    this.el.append(this.pre, row);
    document.body.append(this.el);

    engine.listen(window, 'keydown', (e) => { if (e.code === engine.config.debug.toggleKey) this.el.hidden = !this.el.hidden; });
    this._render();
  }

  noteError(message) { this.errors++; this.lastError = message; }

  update(dt) {
    this._t += dt;
    if (this._t < 0.25 || this.el.hidden) return;
    this._t = 0;
    this._render();
  }

  _render() {
    const e = this.engine;
    const info = e.renderer.getInfo();
    const s = e.loop?.stats ?? { fps: 0, frameMs: 0, maxMs: 0 };
    const sz = e.renderer.size;
    const pct = Math.round(e.state.loading.ratio * 100);
    for (const [name, b] of this.presetButtons) b.classList.toggle('on', name === e.settings.presetName);
    this.pre.textContent =
      `${e.config.name} ${e.config.version}  ·  three r${info.revision}\n` +
      `FPS ${s.fps.toFixed(1)}   frame ${s.frameMs.toFixed(1)} ms (max ${s.maxMs.toFixed(1)})\n` +
      `Scene     ${e.state.sceneName ?? '-'}\n` +
      `Phase     ${e.state.phase}\n` +
      `Resolution ${sz.width}×${sz.height} css → ${info.bufferWidth}×${info.bufferHeight} px  (pr ${sz.pixelRatio.toFixed(2)}, scale ${e.renderer.resolutionScale.toFixed(2)})\n` +
      `Graphics  ${e.settings.presetName}${e.settings.values.adaptive.enabled ? ' + adaptive' : ''}\n` +
      `Loading   ${e.state.loading.label || '-'} (${pct}%)\n` +
      `GPU       WebGL${info.webgl}  ${info.gpu}\n` +
      `Draw calls ${info.calls}  tris ${info.triangles}  geometries ${info.geometries}  textures ${info.textures}\n` +
      `Errors    ${this.errors}${this.lastError ? '  last: ' + this.lastError : ''}`;
  }

  dispose() { this.el.remove(); }
}
