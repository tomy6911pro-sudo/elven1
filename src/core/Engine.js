import { CONFIG } from '../config.js';
import { EventBus } from './EventBus.js';
import { GameState, Phase } from './GameState.js';
import { GameLoop } from './GameLoop.js';
import { Renderer } from './Renderer.js';
import { SceneManager } from './SceneManager.js';
import { AssetManager } from './AssetManager.js';
import { EngineError, toUserError } from './Errors.js';
import { detectCapabilities } from './Capabilities.js';
import { paint, sleep } from './Async.js';
import { GraphicsSettings } from '../graphics/GraphicsSettings.js';
import { AdaptiveQuality } from '../graphics/AdaptiveQuality.js';
import { DebugPanel } from '../ui/DebugPanel.js';
import { registerScenes } from '../scenes/index.js';

// Composition root: owns every subsystem, runs the boot sequence, drives the frame loop and cleans up.
export class Engine {
  constructor({ loading, errors, config = CONFIG }) {
    this.config = config;
    this.loadingUI = loading;
    this.errorsUI = errors;
    this.events = new EventBus();
    this.state = new GameState(this.events);
    this.dom = { root: document.getElementById('game-root'), canvas: document.getElementById('game-canvas') };
    if (!this.dom.root || !this.dom.canvas) throw new EngineError('UNKNOWN', 'index.html is missing #game-root / #game-canvas');

    this.capabilities = null; this.settings = null; this.renderer = null; this.assets = null;
    this.scenes = null; this.adaptive = null; this.debug = null; this.loop = null;
    this.debugEnabled = this._resolveDebugFlag();
    this._systems = [];
    this._cleanups = [];
    this._disposed = false;
  }

  // ---- lifecycle -------------------------------------------------------------------------------
  async boot() {
    const t0 = performance.now();
    try {
      this.state.setPhase(Phase.LOADING);

      this._report(0, 'بررسی توانایی‌های دستگاه'); await paint();
      this.capabilities = detectCapabilities();
      if (this.capabilities.webgl === 0) throw new EngineError('WEBGL_UNAVAILABLE', 'No WebGL context could be created');
      if (this.capabilities.webgl < 2) throw new EngineError('WEBGL2_REQUIRED', 'WebGL 2 is required but only WebGL 1 is available');
      this.settings = new GraphicsSettings(this.events, GraphicsSettings.pickDefault(this.capabilities, this.config));

      this._report(0.05, 'آماده‌سازی موتور گرافیکی'); await paint();
      this.renderer = new Renderer({
        canvas: this.dom.canvas, container: this.dom.root, settings: this.settings,
        capabilities: this.capabilities, events: this.events,
      });
      this.renderer.init();
      this._wireRuntimeEvents();
      if (this.debugEnabled) this.debug = new DebugPanel(this);

      this._report(0.2, 'راه‌اندازی مدیریت منابع'); await paint();
      this.assets = new AssetManager({
        events: this.events, basePath: this.config.assets.basePath, concurrency: this.config.assets.concurrency,
        maxAnisotropy: Math.min(this.capabilities.maxAnisotropy, 8),
      });

      this._report(0.3, 'آماده‌سازی وضعیت بازی'); await paint();
      this.state.reset(); this.state.setPhase(Phase.LOADING);
      this.adaptive = new AdaptiveQuality(this.renderer, this.settings);
      this.addSystem(this.adaptive);

      this.scenes = new SceneManager(this);
      registerScenes(this.scenes);
      await this.scenes.load(this.config.initialScene, (r, label) => this._report(0.35 + 0.65 * r, label));

      const wait = this.config.boot.minLoadingMs - (performance.now() - t0);
      if (wait > 0) await sleep(wait); // avoid a loading-screen flash on fast devices
      this._report(1, 'آماده');
      this.state.setPhase(Phase.READY);
      await this.loadingUI.hide();

      this.loop = new GameLoop({
        update: (dt, t) => this._update(dt, t), render: () => this._render(),
        onFatal: (err) => this.fail(new EngineError('RUNTIME_ERROR', `Frame loop aborted: ${err?.message ?? err}`, { cause: err })),
      });
      this.loop.start();
      this.state.setPhase(Phase.RUNNING);
    } catch (err) {
      this.state.setPhase(Phase.ERROR);
      this.dispose();
      throw err; // main.js shows the error screen
    }
  }

  /** Fatal runtime failure after boot: stop, tell the player, keep the page responsive. */
  fail(err) {
    console.error('[Engine] fatal error', err);
    this.loop?.stop();
    this.state.setPhase(Phase.ERROR);
    this.errorsUI.show(toUserError(err));
  }

  addSystem(system) {
    system.init(this);
    this._systems = [...this._systems, system].sort((a, b) => a.priority - b.priority);
    return system;
  }

  listen(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this._cleanups.push(() => target.removeEventListener(type, fn, opts));
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.loop?.stop();
    for (const fn of this._cleanups.splice(0).reverse()) fn();
    for (const s of this._systems) s.dispose();
    this._systems = [];
    this.debug?.dispose();
    this.scenes?.dispose();
    this.assets?.dispose();
    this.renderer?.dispose();
    this.events.clear();
  }

  // ---- internals ---------------------------------------------------------------------------------
  _report(ratio, label) {
    this.state.setLoading(label, ratio);
    this.loadingUI.set(ratio, label);
  }

  _resolveDebugFlag() {
    const { allowed, storageKey } = this.config.debug;
    if (!allowed) return false;
    try {
      const q = new URLSearchParams(location.search).get('debug');
      if (q === '1') localStorage.setItem(storageKey, '1');
      else if (q === '0') localStorage.removeItem(storageKey);
      return localStorage.getItem(storageKey) === '1' || q === '1';
    } catch (err) {
      console.warn('[Engine] localStorage unavailable; debug flag read from URL only', err);
      return new URLSearchParams(location.search).get('debug') === '1';
    }
  }

  _wireRuntimeEvents() {
    const off = [
      this.events.on('resize', (size) => this.scenes?.current?.onResize(size)),
      this.events.on('graphics:changed', (s) => {
        this.renderer.applySettings(s.values);
        this.scenes?.current?.onGraphicsChanged(s.values);
      }),
      this.events.on('renderer:contextlost', () => {
        console.warn('[Engine] WebGL context lost; pausing');
        this.loop?.pause(); this.state.setPhase(Phase.PAUSED);
      }),
      this.events.on('renderer:contextrestored', () => {
        console.warn('[Engine] WebGL context restored; resuming');
        this.scenes?.current?.onContextRestored();
        this.renderer.requestShadowUpdate();
        this.loop?.resume(); this.state.setPhase(Phase.RUNNING);
      }),
    ];
    this._cleanups.push(...off);
    // Runtime errors outside the frame loop are logged by the browser; we also count them for the debug panel.
    this.listen(window, 'error', (e) => this.debug?.noteError(e.message));
    this.listen(window, 'unhandledrejection', (e) => this.debug?.noteError(String(e.reason?.message ?? e.reason)));
  }

  _update(dt, time) {
    this.renderer.syncSize();
    const systems = this._systems;
    for (let i = 0; i < systems.length; i++) systems[i].update(dt, time);
    this.scenes.update(dt, time);
    this.debug?.update(dt);
  }

  _render() { this.scenes.render(this.renderer); }
}
