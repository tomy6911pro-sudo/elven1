import { QuestHud } from '../ui/QuestHud.js';
import { MiniMap } from '../ui/MiniMap.js';
import { Samen } from '../npc/Samen.js';
import { FoodTray } from '../items/FoodTray.js';
import { SamenMeetingCinematic } from '../cinematics/SamenMeetingCinematic.js';
import { HOUSES, groundHeight } from '../world/village/VillageMap.js';

const QUEST_KEYS = Object.freeze({
  stage: 'firstVillageQuest.stage',
  hasTray: 'inventory.foodTray'
});

function findHouseDoor(doors, houseId) {
  return doors?.find((door) => door.id === houseId || door.houseId === houseId) || null;
}

function fallbackDoorForHouseB() {
  const house = HOUSES.find((item) => item.id === 'B');

  if (!house) {
    return {
      id: 'B',
      x: -14.5,
      z: 42.2,
      rot: Math.PI / 2
    };
  }

  const frontX = Math.sin(house.rot);
  const frontZ = Math.cos(house.rot);

  return {
    id: 'B',
    x: house.x + frontX * 4.45,
    z: house.z + frontZ * 4.45,
    rot: house.rot
  };
}

export class FirstVillageQuest {
  constructor(scene, {
    houseId = 'B',
    audio = {}
  } = {}) {
    this.scene = scene;
    this.engine = scene.engine;
    this.state = scene.engine.state;
    this.houseId = houseId;
    this.audio = audio;

    this.active = false;
    this.completed = false;
    this.disposed = false;

    this.homeDoor = null;
    this.samen = null;
    this.tray = null;
    this.meeting = null;
    this.hud = null;
    this.minimap = null;

    this.stage = 'idle';

    this.homeRadius = 2.45;
    this.meetingRadius = 3.2;
  }

  start() {
    if (this.active || this.disposed) return;

    this.active = true;

    this.homeDoor =
      findHouseDoor(this.scene.houseDoors, this.houseId) ||
      fallbackDoorForHouseB();

    this._createHud();
    this._createSamen();
    this._createTray();

    this.stage = this.state.get(QUEST_KEYS.stage, 'go-home');

    if (this.stage === 'go-home') {
      this.hud.showQuest('به خانه برگرد');
      this.minimap.setCaption('خانه آرِن');
    }

    this.state.set(QUEST_KEYS.stage, this.stage);
  }

  _createHud() {
    this.hud = new QuestHud();

    this.minimap = new MiniMap({
      getPlayerPosition: () => this.scene.player.position,
      getTargetPosition: () => this.homeDoor
    });

    this.minimap.show();
  }

  _createSamen() {
    this.samen = new Samen();

    const door = this.homeDoor;
    const toPathX = -Math.sin(door.rot || 0);
    const toPathZ = -Math.cos(door.rot || 0);

    const x = door.x + toPathX * 1.35;
    const z = door.z + toPathZ * 1.35;

    this.samen.setPosition(
      x,
      z,
      Math.atan2(this.scene.player.position.x - x, this.scene.player.position.z - z)
    );

    this.scene.scene.add(this.samen.root);
  }

  _createTray() {
    this.tray = new FoodTray();
  }

  update(dt) {
    if (!this.active || this.disposed || this.completed) return;

    this.samen?.update(dt);
    this.minimap?.update();

    if (this.meeting?.active) {
      this.meeting.update(dt);
      return;
    }

    if (this.stage === 'go-home') {
      this._updateGoHome();
    }
  }

  _updateGoHome() {
    const player = this.scene.player.position;
    const door = this.homeDoor;

    const distanceToHome = Math.hypot(
      player.x - door.x,
      player.z - door.z
    );

    const distanceToSamen = Math.hypot(
      player.x - this.samen.root.position.x,
      player.z - this.samen.root.position.z
    );

    if (
      distanceToHome <= this.homeRadius ||
      distanceToSamen <= this.meetingRadius
    ) {
      this._startMeeting();
    }
  }

  async _startMeeting() {
    if (this.stage !== 'go-home') return;

    this.stage = 'meeting-samen';
    this.state.set(QUEST_KEYS.stage, this.stage);

    this.hud.setObjective('با سامِن صحبت کن');

    this.meeting = new SamenMeetingCinematic(this.scene, {
      samen: this.samen,
      tray: this.tray,
      homeDoor: this.homeDoor,
      audio: this.audio
    });

    await this.meeting.start();

    if (this.disposed) return;

    this.state.set(QUEST_KEYS.hasTray, true);

    this.stage = 'deliver-food-tray';
    this.state.set(QUEST_KEYS.stage, this.stage);

    this.hud.showQuest('سینی غذا را به خانه خانم مهتاب ببر');
    this.minimap.setCaption('مأموریت بعدی');

    this.completed = true;
  }

  dispose() {
    if (this.disposed) return;

    this.disposed = true;

    this.meeting?.dispose();
    this.meeting = null;

    this.hud?.dispose();
    this.hud = null;

    this.minimap?.dispose();
    this.minimap = null;

    this.samen?.dispose();
    this.samen?.root?.remove();
    this.samen = null;

    this.tray?.dispose();
    this.tray = null;
  }
}