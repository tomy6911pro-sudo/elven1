// Contract for every future gameplay system (player, NPCs, dialogue, quests, audio, ...).
// Systems are registered with engine.addSystem() and updated every frame in ascending `priority`.
export class System {
  constructor(name, priority = 0) { this.name = name; this.priority = priority; this.engine = null; }
  init(engine) { this.engine = engine; }
  update(/* dt, time */) {}
  dispose() { this.engine = null; }
}
