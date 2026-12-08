// Minimal pub/sub used to decouple systems. Handler errors are logged, never swallowed.
export class EventBus {
  #handlers = new Map();
  on(type, fn) {
    let set = this.#handlers.get(type);
    if (!set) { set = new Set(); this.#handlers.set(type, set); }
    set.add(fn);
    return () => this.off(type, fn);
  }
  off(type, fn) { this.#handlers.get(type)?.delete(fn); }
  emit(type, payload) {
    const set = this.#handlers.get(type);
    if (!set) return;
    for (const fn of set) {
      try { fn(payload); } catch (err) { console.error(`[EventBus] handler for "${type}" threw`, err); }
    }
  }
  clear() { this.#handlers.clear(); }
}
