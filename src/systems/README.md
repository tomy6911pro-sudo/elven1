# systems/

Intentionally empty in Phase 1. Every future gameplay system lives here as a class extending
`core/System.js` and is registered with `engine.addSystem(new MySystem())`.

Planned (not implemented): player controller, NPCs, interaction, dialogue, quests, inventory, combat,
audio, save/load, educational challenges, cutscenes, UI manager.

Contract: `init(engine)`, `update(dt, time)`, `dispose()`; run in ascending `priority`.
Cross-system communication goes through `engine.events` (EventBus) and `engine.state` (GameState).
