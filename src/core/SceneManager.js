import { EngineError } from './Errors.js';

// Registers scene classes by key, loads one at a time (with progress), swaps and disposes the previous scene.
export class SceneManager {
  constructor(engine) {
    this.engine = engine;
    this.registry = new Map();
    this.current = null;
    this._loading = false;
  }

  register(key, SceneClass) { this.registry.set(key, SceneClass); }

  async load(key, onProgress = () => {}) {
    const e = this.engine;
    if (this._loading) throw new EngineError('SCENE_LOAD_FAILED', `Cannot load "${key}": another scene is still loading`);
    const SceneClass = this.registry.get(key);
    if (!SceneClass) throw new EngineError('SCENE_LOAD_FAILED', `Scene "${key}" is not registered`);

    this._loading = true;
    let next = null;
    try {
      next = new SceneClass(e);
      await next.load((ratio, label) => onProgress(ratio * 0.9, label));
      next.onResize(e.renderer.size);
      next.onGraphicsChanged(e.settings.values);
      e.renderer.three.shadowMap.autoUpdate = !next.staticShadows;
      onProgress(0.92, 'کامپایل شیدرها');
      await e.renderer.precompile(next.scene, next.camera);
    } catch (cause) {
      next?.dispose();
      throw cause instanceof EngineError ? cause
        : new EngineError('SCENE_LOAD_FAILED', `Scene "${key}" failed to load: ${cause?.message ?? cause}`, { cause });
    } finally {
      this._loading = false;
    }

    const prev = this.current;
    if (prev) { prev.exit(); prev.dispose(); }
    this.current = next;
    next.enter();
    e.renderer.requestShadowUpdate();
    e.state.setScene(next.name);
    e.events.emit('scene:changed', { key, name: next.name });
    onProgress(1, 'آماده');
    return next;
  }

  update(dt, time) { this.current?.update(dt, time); }
  render(renderer) { if (this.current) renderer.render(this.current.scene, this.current.camera); }

  dispose() {
    if (this.current) { this.current.exit(); this.current.dispose(); this.current = null; }
    this.registry.clear();
  }
}
