import * as THREE from 'three';
import { EngineError } from './Errors.js';

const SHADOW_TYPES = { soft: THREE.PCFSoftShadowMap, pcf: THREE.PCFShadowMap, basic: THREE.BasicShadowMap };

// Owns the WebGLRenderer: color management, shadows, DPR / resolution scaling, resize and context loss.
export class Renderer {
  constructor({ canvas, container, settings, capabilities, events }) {
    this.canvas = canvas; this.container = container; this.settings = settings;
    this.capabilities = capabilities; this.events = events;
    this.three = null;
    this.resolutionScale = 1; // driven by AdaptiveQuality
    this.size = { width: 1, height: 1, pixelRatio: 1 };
    this._dirty = true; this._dpr = 0; this._cleanups = []; this._v2 = new THREE.Vector2();
  }

  init() {
    const v = this.settings.values;
    try {
      // `antialias` is a context-creation flag: it cannot change after this point.
      this.three = new THREE.WebGLRenderer({
        canvas: this.canvas, antialias: v.antialias, alpha: false, stencil: false, powerPreference: 'high-performance',
      });
    } catch (cause) {
      throw new EngineError('RENDERER_INIT_FAILED', 'THREE.WebGLRenderer could not be created', { cause });
    }
    const r = this.three;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.95;
    r.setClearColor(0x0b0d12, 1);
    this._applyShadows(v);
    this._observe();
    this.resize(true);
  }

  _listen(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this._cleanups.push(() => target.removeEventListener(type, fn, opts));
  }

  _observe() {
    const mark = () => { this._dirty = true; };
    const ro = new ResizeObserver(mark);
    ro.observe(this.container);
    this._cleanups.push(() => ro.disconnect());
    this._listen(window, 'resize', mark);
    this._listen(window, 'orientationchange', mark);
    if (window.visualViewport) this._listen(window.visualViewport, 'resize', mark);
    this._listen(this.canvas, 'webglcontextlost', (e) => { e.preventDefault(); this.events.emit('renderer:contextlost'); });
    this._listen(this.canvas, 'webglcontextrestored', () => this.events.emit('renderer:contextrestored'));
  }

  _applyShadows(v) {
    const sm = this.three.shadowMap;
    sm.enabled = v.shadows.enabled;
    sm.type = SHADOW_TYPES[v.shadows.type] ?? THREE.PCFShadowMap;
    this.requestShadowUpdate();
  }

  /** Static scenes render shadows once (autoUpdate=false); call this whenever shadow casters change. */
  requestShadowUpdate() { this.three.shadowMap.needsUpdate = true; }

  applySettings(v) { this._applyShadows(v); this.resize(true); }

  setResolutionScale(s) {
    if (Math.abs(s - this.resolutionScale) < 1e-3) return;
    this.resolutionScale = s;
    this.resize();
  }

  /** Cheap per-frame check; only measures layout when something actually changed. */
  syncSize() { if (this._dirty || window.devicePixelRatio !== this._dpr) this.resize(); }

  resize(force = false) {
    // Layout dimensions stay in game coordinates even when CSS rotates its parent.
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const dpr = window.devicePixelRatio || 1;
    const pr = Math.max(0.5, Math.min(dpr, this.settings.values.pixelRatioCap) * this.resolutionScale);
    this._dirty = false; this._dpr = dpr;
    const s = this.size;
    if (!force && width === s.width && height === s.height && pr === s.pixelRatio) return false;
    this.three.setPixelRatio(pr);
    this.three.setSize(width, height, false); // canvas CSS size is handled by the stylesheet
    s.width = width; s.height = height; s.pixelRatio = pr;
    this.events.emit('resize', s);
    return true;
  }

  async precompile(scene, camera) {
    try {
      if (this.three.compileAsync) await this.three.compileAsync(scene, camera);
      else this.three.compile(scene, camera);
    } catch (err) {
      console.warn('[Renderer] shader precompile failed; shaders will compile on the first frame instead', err);
    }
  }

  render(scene, camera) { this.three.render(scene, camera); }

  getInfo() {
    const r = this.three;
    r.getDrawingBufferSize(this._v2);
    return {
      gpu: this.capabilities.gpu, webgl: this.capabilities.webgl, revision: THREE.REVISION,
      bufferWidth: this._v2.x, bufferHeight: this._v2.y,
      calls: r.info.render.calls, triangles: r.info.render.triangles,
      geometries: r.info.memory.geometries, textures: r.info.memory.textures,
    };
  }

  dispose() {
    for (const fn of this._cleanups.splice(0).reverse()) fn();
    if (this.three) { this.three.dispose(); this.three.forceContextLoss(); this.three = null; }
  }
}
