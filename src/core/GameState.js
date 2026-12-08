// Single source of truth for high-level game state. Gameplay data (quests, inventory...) will live in `data`.
export const Phase = Object.freeze({
  BOOT: 'boot', LOADING: 'loading', READY: 'ready', RUNNING: 'running', PAUSED: 'paused', ERROR: 'error',
});

export class GameState {
  constructor(events) {
    this.events = events;
    this.reset();
  }
  reset() {
    this.phase = Phase.BOOT;
    this.sceneName = null;
    this.loading = { label: '', ratio: 0 };
    this.data = {};
  }
  setPhase(phase) {
    if (!Object.values(Phase).includes(phase)) throw new Error(`Unknown phase "${phase}"`);
    if (phase === this.phase) return;
    const prev = this.phase;
    this.phase = phase;
    this.events.emit('state:phase', { phase, prev });
  }
  setScene(name) { this.sceneName = name; }
  setLoading(label, ratio) { this.loading.label = label; this.loading.ratio = ratio; }
  get(key, fallback) { return key in this.data ? this.data[key] : fallback; }
  set(key, value) { this.data[key] = value; this.events.emit('state:changed', { key, value }); }
  // Future save/load will serialise exactly this object; keep it plain JSON.
  snapshot() { return { version: 1, data: structuredClone(this.data) }; }
  restore(snapshot) {
    if (!snapshot || snapshot.version !== 1) throw new Error('Unsupported save snapshot version');
    this.data = structuredClone(snapshot.data);
    this.events.emit('state:restored', this.data);
  }
}
