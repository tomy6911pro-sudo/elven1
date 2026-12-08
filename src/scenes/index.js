import { TechTestScene } from './TechTestScene.js';
import { VillageScene } from './VillageScene.js';

// The single place where scenes are registered. Phase 2+ adds the real village scene here.
export function registerScenes(manager) {
  manager.register('techTest', TechTestScene);
  manager.register('village', VillageScene);
}
