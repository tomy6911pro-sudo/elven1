import * as THREE from '../vendor/three/three.module.js';
import { QuestHud } from '../ui/QuestHud.js';
import { MiniMap } from '../ui/MiniMap.js';
import { MathQuestionPanel } from '../ui/MathQuestionPanel.js';
import { groundHeight } from '../world/village/VillageMap.js';

/*
 * مأموریت سه سنگ جادویی و سه صندوق — قابل توسعه
 *
 * متن سؤال‌های هر سنگ اینجاست و فعلاً عمداً خالی است؛ بعداً فقط همین‌جا پر می‌شوند:
 *   { question: 'متن سؤال', options: [گزینه‌ها], answer: گزینه‌ی درست }
 * تا وقتی سؤالی خالی باشد، پنل یک دکمه‌ی «ادامه بده» نشان می‌دهد تا مسیر بازی تست‌پذیر بماند.
 */
const STONE_QUESTIONS = [
  [
    { question: '', options: [], answer: null },
    { question: '', options: [], answer: null },
    { question: '', options: [], answer: null }
  ],
  [
    { question: '', options: [], answer: null },
    { question: '', options: [], answer: null },
    { question: '', options: [], answer: null }
  ],
  [
    { question: '', options: [], answer: null },
    { question: '', options: [], answer: null },
    { question: '', options: [], answer: null }
  ]
];

const STONE_POSITIONS = [
  { x: 58, z: 58 },
  { x: -22, z: -40 },
  { x: 62, z: -30 }
];

const CHEST_POSITIONS = [
  { x: 28, z: 64 },
  { x: -24, z: 60 },
  { x: 44, z: -12 }
];

const GATE_POSITION = { x: 18, z: 34 };

const STORAGE_KEY = 'elven.treasureQuest.v1';
const STAR_KEY = 'quests.mahtab.star';
const TOTAL_STARS_KEY = 'stars';

const MESSAGES = Object.freeze({
  start: 'حالا وقتشه راز گنج رو کشف کنی! به نقشه نگاه کن و سنگ‌های جادویی و صندوق‌ها رو پیدا کن.',
  stoneNear: 'برای از بین بردن طلسم این سنگ، باید معماهاش رو حل کنی!',
  spell1: 'طلسم اول شکسته شد!',
  spell2: 'طلسم دوم شکسته شد!',
  spellDone: 'طلسم سنگ جادویی کاملاً شکسته شد!',
  chestLocked: 'این صندوق قفله! سنگ‌های جادویی رو پیدا کن، معماهاشون رو حل کن و کلید رو به دست بیار.',
  gate: 'برای ورود به گنج، هر سه صندوق رو پیدا کن و باز کن!'
});

const STONE_COLORS = [0x38e1ff, 0xc084fc, 0x4ade80];
const STONE_CSS = ['#38e1ff', '#c084fc', '#4ade80'];

const INTERACT_RADIUS = 4.2;
const MESSAGE_RADIUS = 6.5;

function loadSaved() {
  const blank = { activated: false, solvedStones: [], keys: 0, openedChests: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return blank;
    const data = JSON.parse(raw);
    return {
      activated: Boolean(data.activated),
      solvedStones: Array.isArray(data.solvedStones) ? data.solvedStones : [],
      keys: Number(data.keys) || 0,
      openedChests: Array.isArray(data.openedChests) ? data.openedChests : []
    };
  } catch (_) {
    return blank;
  }
}

const KEY_SVG =
  '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">' +
  '<path d="M14.5 2a7 7 0 0 0-6.9 8.2L2 15.8V22h6.2v-4h4v-4h3.1A7 7 0 1 0 14.5 2zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" ' +
  'fill="#fbbf24" stroke="#92400e" stroke-width="0.7"/></svg>';

export class TreasureQuest {
  constructor(scene) {
    this.scene = scene;
    this.engine = scene.engine;
    this.state = scene.engine?.state;
    this.saved = loadSaved();

    this.active = false; // مأموریت شروع شده (ستارهٔ مهتاب گرفته شده)
    this.locked = false; // موقع نمایش سؤال، حرکت قفل است
    this.disposed = false;

    this.stones = [];
    this.chests = [];
    this.gate = null;
    this._nearKey = null;
    this._msgKey = null;
    this._panel = null;
    this._timers = [];

    this._buildObjects();
    this._buildUi();
    this._refreshKeyHud();
  }

  start() {
    if (this.disposed || this.active) return;
    if (this.saved.activated || this._getState(STAR_KEY, false)) {
      this._activate(false);
    }
  }

  // ---------- وضعیت و ذخیره ----------
  _getState(key, fallback) {
    return this.state && typeof this.state.get === 'function' ? this.state.get(key, fallback) : fallback;
  }

  _setState(key, value) {
    if (this.state && typeof this.state.set === 'function') this.state.set(key, value);
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saved));
    } catch (_) { /* ذخیره در دسترس نیست */ }
    this._setState('treasureQuest', { ...this.saved });
  }

  _later(fn, ms) {
    const t = window.setTimeout(() => { if (!this.disposed) fn(); }, ms);
    this._timers.push(t);
    return t;
  }

  // ---------- ساخت اشیای سه‌بعدی ----------
  _buildObjects() {
    const group = new THREE.Group();
    group.visible = false;
    this._root = group;
    this.scene.scene?.add(group);

    STONE_POSITIONS.forEach((pos, i) => {
      const y = groundHeight(pos.x, pos.z);
      const stone = new THREE.Group();
      stone.position.set(pos.x, y, pos.z);

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.15, 0),
        new THREE.MeshStandardMaterial({
          color: STONE_COLORS[i], emissive: STONE_COLORS[i], emissiveIntensity: 0.85, roughness: 0.25
        })
      );
      crystal.position.y = 1.9;
      crystal.scale.y = 1.5;
      stone.add(crystal);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.7, 2.1, 0.7, 8),
        new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.95 })
      );
      base.position.y = 0.35;
      stone.add(base);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.09, 10, 40),
        new THREE.MeshStandardMaterial({ color: STONE_COLORS[i], emissive: STONE_COLORS[i], emissiveIntensity: 0.9 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.12;
      stone.add(ring);

      const light = new THREE.PointLight(STONE_COLORS[i], 14, 11, 1.8);
      light.position.y = 2;
      stone.add(light);

      group.add(stone);
      this.stones.push({ index: i, ...pos, root: stone, crystal, ring, solved: this.saved.solvedStones.includes(i) });
    });

    CHEST_POSITIONS.forEach((pos, i) => {
      const y = groundHeight(pos.x, pos.z);
      const chest = new THREE.Group();
      chest.position.set(pos.x, y, pos.z);
      chest.rotation.y = i * 1.1;

      const wood = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.85 });
      const gold = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.7, roughness: 0.35, emissive: 0x92400e, emissiveIntensity: 0.35 });

      const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.05, 1.25), wood);
      body.position.y = 0.55;
      chest.add(body);

      const lidPivot = new THREE.Group();
      lidPivot.position.set(0, 1.05, -0.62);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.42, 1.3), wood);
      lid.position.set(0, 0.21, 0.62);
      lidPivot.add(lid);
      chest.add(lidPivot);

      const band = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 1.32), gold);
      band.position.y = 0.66;
      chest.add(band);

      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.16), gold);
      lock.position.set(0, 0.95, 0.68);
      chest.add(lock);

      group.add(chest);
      this.chests.push({
        index: i, ...pos, root: chest, lidPivot,
        opened: this.saved.openedChests.includes(i)
      });
    });

    // دروازهٔ جادویی — فعلاً بسته است و چیزی پشتش نیست
    const gy = groundHeight(GATE_POSITION.x, GATE_POSITION.z);
    const gate = new THREE.Group();
    gate.position.set(GATE_POSITION.x, gy, GATE_POSITION.z);

    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
    [-2.1, 2.1].forEach((x) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.4, 0.9), pillarMat);
      pillar.position.set(x, 2.7, 0);
      gate.add(pillar);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.8, 0.9), pillarMat);
    lintel.position.y = 5.5;
    gate.add(lintel);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.16, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 1.1 })
    );
    ring.position.y = 2.9;
    gate.add(ring);

    const veil = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 40),
      new THREE.MeshBasicMaterial({ color: 0x7e22ce, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    veil.position.y = 2.9;
    gate.add(veil);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 0),
      new THREE.MeshStandardMaterial({ color: 0xd8b4fe, emissive: 0xa855f7, emissiveIntensity: 1.2 })
    );
    crystal.position.y = 6.5;
    gate.add(crystal);

    group.add(gate);
    this.gate = { ...GATE_POSITION, root: gate, ring, crystal };

    this._applySavedVisibility();
  }

  _applySavedVisibility() {
    for (const s of this.stones) {
      s.root.visible = !s.solved;
    }
    for (const c of this.chests) {
      c.root.visible = !c.opened;
    }
  }

  // ---------- رابط کاربری ----------
  _buildUi() {
    this.hud = new QuestHud();

    this.keyHud = document.createElement('div');
    this.keyHud.className = 'elven-key-hud';
    this.keyHud.innerHTML = `${KEY_SVG}<span class="elven-key-count"></span>`;
    this.keyHud.hidden = true;
    document.body.appendChild(this.keyHud);
    this._keyCountEl = this.keyHud.querySelector('.elven-key-count');

    this.interactBtn = document.createElement('button');
    this.interactBtn.type = 'button';
    this.interactBtn.className = 'elven-interact-btn';
    this.interactBtn.textContent = 'تعامل';
    this.interactBtn.hidden = true;
    this.interactBtn.addEventListener('click', () => this._onInteract());
    document.body.appendChild(this.interactBtn);
  }

  _refreshKeyHud() {
    const n = this.saved.keys;
    this.keyHud.hidden = !(this.active && n > 0);
    this._keyCountEl.textContent = n.toString().replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
  }

  _activate(announce) {
    if (this.active || this.disposed) return;
    this.active = true;
    this.saved.activated = true;
    this._save();
    this._root.visible = true;

    this.minimap = new MiniMap({
      getPlayerPosition: () => this.scene.player?.position,
      getTargetPosition: () => null
    });
    this.minimap.setShowRoute(false);
    this.minimap.setCaption('سنگ‌های جادویی و صندوق‌ها');
    this.minimap.show();
    this._refreshMarkers();
    this._refreshKeyHud();

    if (announce) {
      this._playVictory();
      this.hud.showQuest(MESSAGES.start);
    } else {
      this.hud.setObjective(this.saved.openedChests.length >= 3 ? MESSAGES.gate : 'سنگ جادویی پیدا کن و کلید بگیر');
    }
  }

  _refreshMarkers() {
    if (!this.minimap) return;
    const markers = [];
    for (const s of this.stones) {
      if (!s.solved) markers.push({ x: s.x, z: s.z, color: STONE_CSS[s.index], radius: 7 });
    }
    for (const c of this.chests) {
      if (!c.opened) markers.push({ x: c.x, z: c.z, color: '#f59e0b', radius: 6, stroke: '#fff7ed' });
    }
    this.minimap.setMarkers(markers);
  }

  // ---------- صدا و امتیاز ----------
  _playVictory() {
    try {
      const audio = new Audio('assets/audio/victory.mp3');
      audio.volume = 0.9;
      audio.play().catch(() => {});
    } catch (_) { /* صدا اختیاری است */ }
  }

  _addScore() {
    const total = Number(this._getState(TOTAL_STARS_KEY, 0)) + 1;
    this._setState(TOTAL_STARS_KEY, total);

    let starBar = document.getElementById('elven-star-bar');
    if (!starBar) {
      starBar = document.createElement('div');
      starBar.id = 'elven-star-bar';
      starBar.className = 'elven-star-bar';
      document.body.appendChild(starBar);
    }
    const fa = total.toString().replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
    starBar.innerHTML = `<span class="elven-star-icon">⭐</span><span>${fa} ستاره</span>`;
    starBar.classList.remove('is-popping');
    void starBar.offsetWidth;
    starBar.classList.add('is-popping');
  }

  // ---------- قفل حرکت ----------
  _setLocked(locked) {
    this.locked = locked;
    const controls = this.scene.controls;
    if (!controls) return;
    if (locked) {
      controls.releaseAll?.();
      if (controls.root) {
        controls.root.hidden = true;
        controls.root.style.pointerEvents = 'none';
        controls.root.setAttribute('aria-hidden', 'true');
      }
    } else if (controls.root) {
      controls.root.hidden = false;
      controls.root.style.pointerEvents = '';
      controls.root.removeAttribute('aria-hidden');
    }
  }

  // ---------- به‌روزرسانی ----------
  update(dt) {
    if (this.disposed) return;

    if (!this.active) {
      if (this._getState(STAR_KEY, false)) this._activate(true);
      return;
    }

    const t = performance.now() / 1000;
    for (const s of this.stones) {
      if (s.solved) continue;
      s.crystal.rotation.y += dt * 0.9;
      s.crystal.position.y = 1.9 + Math.sin(t * 1.6 + s.index) * 0.22;
      s.ring.rotation.z += dt * 0.4;
    }
    if (this.gate) {
      this.gate.ring.rotation.z += dt * 0.5;
      this.gate.crystal.rotation.y += dt * 1.2;
    }

    this.minimap?.update();

    if (this.locked) {
      this.interactBtn.hidden = true;
      return;
    }

    const player = this.scene.player?.position;
    if (!player) return;

    let near = null;
    for (const s of this.stones) {
      if (s.solved) continue;
      const d = Math.hypot(player.x - s.x, player.z - s.z);
      if (d <= MESSAGE_RADIUS && this._msgKey !== `stone${s.index}`) {
        this._msgKey = `stone${s.index}`;
        this.hud.showQuest(MESSAGES.stoneNear);
      }
      if (d <= INTERACT_RADIUS) near = { type: 'stone', item: s };
    }
    for (const c of this.chests) {
      if (c.opened) continue;
      const d = Math.hypot(player.x - c.x, player.z - c.z);
      if (d <= MESSAGE_RADIUS && this._msgKey !== `chest${c.index}`) {
        this._msgKey = `chest${c.index}`;
        if (this.saved.keys <= 0) this.hud.showQuest(MESSAGES.chestLocked);
      }
      if (d <= INTERACT_RADIUS) near = { type: 'chest', item: c };
    }
    if (this.gate) {
      const d = Math.hypot(player.x - this.gate.x, player.z - this.gate.z);
      if (d <= MESSAGE_RADIUS && this._msgKey !== 'gate') {
        this._msgKey = 'gate';
        this.hud.showQuest(MESSAGES.gate);
      }
    }
    if (!near) this._msgKey = null;

    this._near = near;
    this.interactBtn.hidden = !near;
  }

  _onInteract() {
    if (!this._near || this.locked || this.disposed) return;
    if (this._near.type === 'stone') {
      this._startStoneChallenge(this._near.item);
    } else if (this._near.type === 'chest') {
      this._openChest(this._near.item);
    }
  }

  // ---------- چالش سنگ ----------
  async _startStoneChallenge(stone) {
    this._setLocked(true);
    this.interactBtn.hidden = true;

    const questions = STONE_QUESTIONS[stone.index] || [];
    const afterMessages = [MESSAGES.spell1, MESSAGES.spell2, MESSAGES.spellDone];

    for (let i = 0; i < questions.length; i += 1) {
      const ok = await this._askQuestion(questions[i]);
      if (this.disposed) return;
      if (!ok) break;
      this.hud.showQuest(afterMessages[i] || '', { banner: true });
      if (i < questions.length - 1) await this._wait(1400);
    }

    if (this.disposed) return;

    stone.solved = true;
    if (!this.saved.solvedStones.includes(stone.index)) this.saved.solvedStones.push(stone.index);
    this.saved.keys += 1;
    this._save();

    stone.root.visible = false;
    this._refreshMarkers();
    this._refreshKeyHud();
    this._addScore();
    this._playVictory();

    this._setLocked(false);
    this.hud.setObjective('کلید را گرفتی! حالا یک صندوق باز کن');
  }

  _wait(ms) {
    return new Promise((resolve) => {
      const t = window.setTimeout(resolve, ms);
      this._timers.push(t);
    });
  }

  _askQuestion(q) {
    return new Promise((resolve) => {
      const empty = !q || !q.options || q.options.length === 0;
      this._panel = new MathQuestionPanel({
        question: empty ? '' : q.question,
        options: empty ? [] : q.options,
        answer: empty ? null : q.answer,
        onAnswer: (correct) => {
          this._panel?.dispose();
          this._panel = null;
          resolve(correct);
        }
      });
      const label = this._panel.root.querySelector('.elven-math-label');
      if (label) label.textContent = 'معمای سنگ جادویی';
      if (empty) {
        // سؤال هنوز نوشته نشده: دکمهٔ ادامه تا مسیر بازی قابل تست بماند.
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'elven-math-option';
        btn.textContent = 'ادامه بده ▸';
        btn.addEventListener('click', () => this._panel?._choose(null, btn));
        this._panel.optionsEl.append(btn);
        this._panel.buttons.push(btn);
      }
      this._panel.show();
    });
  }

  // ---------- صندوق ----------
  _openChest(chest) {
    if (this.saved.keys <= 0) {
      this.hud.showQuest(MESSAGES.chestLocked);
      return;
    }
    this.saved.keys -= 1;
    if (!this.saved.openedChests.includes(chest.index)) this.saved.openedChests.push(chest.index);
    chest.opened = true;
    this._save();

    chest.lidPivot.rotation.x = -1.9;
    this._later(() => { chest.root.visible = false; }, 900);

    this._refreshMarkers();
    this._refreshKeyHud();
    this._addScore();
    this._playVictory();

    this.interactBtn.hidden = true;
    this._near = null;
    this.hud.setObjective(
      this.saved.openedChests.length >= 3 ? MESSAGES.gate : 'صندوق باز شد! صندوق بعدی کجاست؟'
    );
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const t of this._timers) window.clearTimeout(t);
    this._panel?.dispose();
    this._panel = null;
    this.minimap?.dispose();
    this.hud?.dispose();
    this.keyHud?.remove();
    this.interactBtn?.remove();
    if (this._root) {
      this.scene.scene?.remove(this._root);
      this._root = null;
    }
    if (this.locked) this._setLocked(false);
  }
}
