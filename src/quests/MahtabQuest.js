
import { QuestHud } from '../ui/QuestHud.js';
import { MiniMap } from '../ui/MiniMap.js';
import { Mahtab } from '../npc/Mahtab.js';
import { MathQuestionPanel } from '../ui/MathQuestionPanel.js';
import { MahtabDeliveryCinematic } from '../cinematics/MahtabDeliveryCinematic.js';
import { HOUSES } from '../world/village/VillageMap.js';

const KEYS = Object.freeze({
  stage: 'mahtabQuest.stage',
  star: 'quests.mahtab.star',
  answered: 'quests.mahtab.answered',
  totalStars: 'stars'
});

const MAHTAB_HOUSE_ID = 'E';

function findHouseDoor(doors, houseId) {
  return doors?.find((d) => d.id === houseId || d.houseId === houseId) || null;
}

function fallbackDoorForHouseE() {
  const house = HOUSES?.find((h) => h.id === MAHTAB_HOUSE_ID);

  if (!house) {
    return {
      id: 'E',
      x: 7.69,
      z: 42.64,
      rot: -Math.PI / 2 + 0.12,
      fx: -0.9928,
      fz: 0.1197
    };
  }

  const fx = Math.sin(house.rot);
  const fz = Math.cos(house.rot);

  return {
    id: 'E',
    x: house.x + fx * 5.35,
    z: house.z + fz * 5.35,
    rot: house.rot,
    fx,
    fz
  };
}

export class MahtabQuest {
  constructor(scene, { audio = {}, tray = null, samen = null } = {}) {
    this.scene = scene;
    this.engine = scene.engine;
    this.state = scene.engine?.state;

    this.audio = audio;
    this.tray = tray;

    // تحویل گرفتن HUD و MiniMap مأموریت اول
    // تا رابط کاربری تکراری ساخته نشود.
    const firstQuest = scene?.firstQuest || null;

    this.samen = samen || firstQuest?.samen || scene.samen || null;
    this.hud = firstQuest?.hud || null;
    this.minimap = firstQuest?.minimap || null;

    // انتقال مالکیت به مأموریت مهتاب
    if (firstQuest) {
      if (this.hud) firstQuest.hud = null;
      if (this.minimap) firstQuest.minimap = null;

      if (this.samen && firstQuest.samen === this.samen) {
        firstQuest.samen = null;
      }
    }

    this.active = false;
    this.completed = false;
    this.disposed = false;

    this.homeDoor = null;
    this.mahtab = null;
    this.cinematic = null;
    this.panel = null;

    this.stage = 'idle';
    this.deliverRadius = 3.2;
    this._bannerTimer = null;
    this._hideTimer = null;
  }

  start() {
    if (this.active || this.disposed) return;

    if (this._getState(KEYS.star, false)) {
      this.completed = true;
      return;
    }

    this.active = true;

    this.homeDoor =
      findHouseDoor(this.scene.houseDoors, MAHTAB_HOUSE_ID) ||
      fallbackDoorForHouseE();

    this._createHud();
    this._createMahtab();

    this.stage = this._getState(KEYS.stage, 'deliver-tray');
    this._setState(KEYS.stage, this.stage);

    if (this.stage === 'deliver-tray') {
      this.hud?.showQuest('سینی غذا را به خانه خانم مهتاب ببر');
      this.minimap?.setCaption('خانه خانم مهتاب');
    }
  }

  _getState(key, defaultValue) {
    if (this.state && typeof this.state.get === 'function') {
      return this.state.get(key, defaultValue);
    }

    return defaultValue;
  }

  _setState(key, value) {
    if (this.state && typeof this.state.set === 'function') {
      this.state.set(key, value);
    }
  }

  _createHud() {
    // فقط در صورت نبود HUD قبلی، نمونه جدید بساز.
    if (!this.hud) {
      this.hud = new QuestHud();
    }

    // فقط در صورت نبود MiniMap قبلی، نمونه جدید بساز.
    if (!this.minimap) {
      this.minimap = new MiniMap({
        getPlayerPosition: () => this.scene.player?.position,
        getTargetPosition: () => this.homeDoor
      });
    } else {
      // MiniMap قبلی را به مقصد جدید متصل کن.
      this.minimap.getPlayerPosition = () =>
        this.scene.player?.position;

      this.minimap.getTargetPosition = () =>
        this.homeDoor;
    }

    this.minimap.show();
  }

  _createMahtab() {
    this.mahtab = new Mahtab();

    const door = this.homeDoor;
    const fx = door.fx ?? Math.sin(door.rot || 0);
    const fz = door.fz ?? Math.cos(door.rot || 0);

    const x = door.x + fx * 1.45;
    const z = door.z + fz * 1.45;

    const playerPos = this.scene.player?.position || {
      x: 0,
      z: 0
    };

    this.mahtab.setPosition(
      x,
      z,
      Math.atan2(playerPos.x - x, playerPos.z - z)
    );

    if (this.scene?.scene && this.mahtab.root) {
      this.scene.scene.add(this.mahtab.root);
    }
  }

  update(dt) {
    if (!this.active || this.disposed || this.completed) return;

    if (this.mahtab?.update) {
      this.mahtab.update(dt, this.scene.player?.position);
    }

    this.minimap?.update();

    if (this.cinematic?.active) {
      if (typeof this.cinematic.update === 'function') {
        this.cinematic.update(dt);
      }

      return;
    }

    if (this.stage === 'deliver-tray') {
      this._updateDeliver();
    }
  }

  _updateDeliver() {
    const player = this.scene.player?.position;
    const m = this.mahtab?.root?.position;

    if (!player || !m) return;

    const distance = Math.hypot(
      player.x - m.x,
      player.z - m.z
    );

    if (distance <= this.deliverRadius) {
      this._startDelivery();
    }
  }

  async _startDelivery() {
    if (this.stage !== 'deliver-tray') return;

    this.stage = 'talking-mahtab';
    this._setState(KEYS.stage, this.stage);

    this.hud?.setObjective('با خانم مهتاب صحبت کن');

    this.cinematic = new MahtabDeliveryCinematic(this.scene, {
      mahtab: this.mahtab,
      tray: this.tray,
      audio: this.audio,
      onAskQuestion: (done) => this._openQuestion(done)
    });

    const correct = await this.cinematic.start();

    if (this.disposed) return;

    if (correct) {
      this._onSuccess();
      return;
    }

    this.stage = 'deliver-tray';
    this._setState(KEYS.stage, this.stage);

    this.hud?.setObjective(
      'سینی غذا را به خانه خانم مهتاب ببر'
    );
  }

  _openQuestion(done) {
    this.panel = new MathQuestionPanel({
      question: '۷ × ۶ = ؟',
      options: [42, 36, 48],
      answer: 42,
      onAnswer: (correct) => {
        this.panel?.dispose();
        this.panel = null;
        done(correct);
      }
    });

    this.panel.show();
  }

  _onSuccess() {
    this.stage = 'done';
    this.completed = true;

    this._setState(KEYS.star, true);
    this._setState(KEYS.answered, true);
    this._setState(KEYS.stage, 'done');

    const totalStars =
      Number(this._getState(KEYS.totalStars, 0)) + 1;

    this._setState(KEYS.totalStars, totalStars);

    this.hud?.showQuest('ستاره‌ی مهتاب را گرفتی');
    this.minimap?.setCaption('مأموریت کامل شد');

    this._showVictoryAndStars(totalStars);

    this._hideTimer = window.setTimeout(() => {
      if (!this.disposed) {
        this._hideCharacters();
        this.minimap?.hide();
      }
    }, 2000);
  }

  _showVictoryAndStars(starCount) {
    let starBar = document.getElementById('elven-star-bar');

    if (!starBar) {
      starBar = document.createElement('div');
      starBar.id = 'elven-star-bar';
      starBar.style.position = 'fixed';
      starBar.style.top = '18px';
      starBar.style.right = '24px';
      starBar.style.display = 'flex';
      starBar.style.alignItems = 'center';
      starBar.style.gap = '8px';
      starBar.style.background = 'rgba(15, 23, 42, 0.85)';
      starBar.style.border = '2px solid #f59e0b';
      starBar.style.padding = '8px 18px';
      starBar.style.borderRadius = '30px';
      starBar.style.boxShadow = '0 0 20px rgba(245, 158, 11, 0.4)';
      starBar.style.zIndex = '9999';
      starBar.style.fontFamily = 'vazir, Tahoma, sans-serif';
      starBar.style.color = '#fff';
      starBar.style.fontSize = '18px';
      starBar.style.fontWeight = 'bold';
      starBar.style.direction = 'rtl';
      starBar.style.transition =
        'transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';

      document.body.appendChild(starBar);
    }

    const persianDigits = (n) =>
      n.toString().replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

    starBar.innerHTML =
      `<span style="font-size:24px;color:#fbbf24;filter:drop-shadow(0 0 6px #f59e0b);">⭐</span>` +
      `<span>${persianDigits(starCount)} ستاره</span>`;

    starBar.style.transform = 'scale(1.25)';

    window.setTimeout(() => {
      if (starBar) starBar.style.transform = 'scale(1.0)';
    }, 350);

    const banner = document.createElement('div');

    banner.style.position = 'fixed';
    banner.style.top = '35%';
    banner.style.left = '50%';
    banner.style.transform = 'translate(-50%, -50%) scale(0.6)';
    banner.style.opacity = '0';
    banner.style.background =
      'linear-gradient(135deg, rgba(30, 27, 75, 0.95), rgba(15, 23, 42, 0.95))';
    banner.style.border = '3px solid #fbbf24';
    banner.style.boxShadow = '0 0 50px rgba(251, 191, 36, 0.6)';
    banner.style.borderRadius = '20px';
    banner.style.padding = '25px 45px';
    banner.style.color = '#fff';
    banner.style.textAlign = 'center';
    banner.style.zIndex = '10000';
    banner.style.direction = 'rtl';
    banner.style.fontFamily = 'vazir, Tahoma, sans-serif';
    banner.style.transition =
      'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';

    banner.innerHTML = `
      <div style="font-size:55px;margin-bottom:8px;">🌟</div>
      <div style="font-size:24px;color:#fde68a;font-weight:bold;margin-bottom:6px;">
        مأموریت با موفقیت انجام شد!
      </div>
      <div style="font-size:16px;color:#cbd5e1;">
        یک ستاره پاداش دریافت کردی
      </div>
    `;

    document.body.appendChild(banner);

    requestAnimationFrame(() => {
      banner.style.opacity = '1';
      banner.style.transform = 'translate(-50%, -50%) scale(1)';
    });

    this._bannerTimer = window.setTimeout(() => {
      banner.style.opacity = '0';
      banner.style.transform =
        'translate(-50%, -50%) scale(0.7)';

      window.setTimeout(() => banner.remove(), 600);
    }, 2800);
  }

  _hideCharacters() {
    if (this.mahtab) {
      if (this.mahtab.root && this.scene?.scene) {
        this.scene.scene.remove(this.mahtab.root);
        this.mahtab.root.visible = false;
      }

      this.mahtab.dispose?.();
      this.mahtab = null;
    }

    if (this.samen) {
      if (this.samen.root && this.scene?.scene) {
        this.scene.scene.remove(this.samen.root);
        this.samen.root.visible = false;
      }

      this.samen.dispose?.();

      if (this.scene?.firstQuest?.samen === this.samen) {
        this.scene.firstQuest.samen = null;
      }

      this.samen = null;
    }
  }

  dispose() {
    if (this.disposed) return;

    this.disposed = true;

    if (this._bannerTimer) {
      window.clearTimeout(this._bannerTimer);
    }

    if (this._hideTimer) {
      window.clearTimeout(this._hideTimer);
    }

    this.cinematic?.dispose();
    this.cinematic = null;

    this.panel?.dispose();
    this.panel = null;

    this.hud?.dispose();
    this.hud = null;

    this.minimap?.dispose();
    this.minimap = null;

    this._hideCharacters();
  }
}
