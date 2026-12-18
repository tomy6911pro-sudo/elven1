import * as THREE from 'three';
import { playVictory } from '../audio/VictorySound.js';
import { QuestHud } from '../ui/QuestHud.js';
import { MiniMap } from '../ui/MiniMap.js';
import { MathQuestionPanel } from '../ui/MathQuestionPanel.js';
import { showSilentObservatory } from '../ui/SilentObservatory.js';
import { showReward } from '../ui/DiamondReward.js';
import { starBar } from '../ui/StarWallet.js';
import { startRiddleMusic } from '../audio/RiddleSound.js';
import { groundHeight } from '../world/village/VillageMap.js';

// پاسخ‌ها با شمارهٔ صفرمبنای گزینه‌ها تعریف می‌شوند.
const quiz = (question, options, ...correct) => ({ question, options, answer: correct.map(i => options[i]) });
const STONE_HINTS = [
  ['برای ساختن کسر مساوی، صورت و مخرج را در یک عدد یکسان ضرب کن.', 'ببین صورت چند برابر شده؛ مخرج هم باید همان‌قدر چند برابر شود.', 'وقتی تکه‌ها هم‌اندازه‌اند، فقط تعدادشان را جمع کن.'],
  ['از تعداد تکه‌های اول، تعداد تکه‌های دوم را کم کن؛ اندازهٔ تکه‌ها تغییر نمی‌کند.', 'مخرجی پیدا کن که هم بر ۳ و هم بر ۴ بخش‌پذیر باشد.', 'یک‌سوم را به کسری با مخرج ۶ تبدیل کن؛ بعد تفریق کن.'],
  ['چهار دسته از همان کسر داری؛ تعداد تکه‌ها بیشتر می‌شود، نه اندازه‌شان.', 'دو نسخه از همان کسر را جمع کن؛ مخرج عوض نمی‌شود.', 'صورت‌ها را در هم و مخرج‌ها را در هم ضرب کن. شکل ساده‌شده هم همان مقدار است.']
];
const CHEST_HINTS = [
  'هفت چیز را بین دو نفر مساوی تقسیم کن. اگر یکی باقی ماند، آن را هم نصف کن.',
  'تقسیم بر ۳ یعنی ضرب در یک‌سوم. بعد اگر شد ساده کن.',
  'برای ضرب کسرها مخرج مشترک لازم نیست؛ صورت‌ها و مخرج‌ها را جداگانه ضرب کن.'
];
const STONE_QUESTIONS = [
  [
    quiz('کدام گزینه یک کسر مساوی با ۳/۵ است؟', ['۶/۱۵', '۹/۱۵', '۴/۱۰', '۵/۱۲'], 1),
    quiz('در تساوی زیر جای خالی چه عددی قرار می‌گیرد؟\n۴/۷ = ۲۰/؟', ['۲۱', '۲۴', '۳۵', '۲۸'], 2),
    quiz('حاصل جمع کسرهای زیر کدام است؟\n۳/۸ + ۲/۸ = ؟', ['۵/۱۶', '۱/۸', '۵/۸', '۶/۸'], 2)
  ],
  [
    quiz('حاصل تفریق زیر کدام است؟\n۷/۹ − ۴/۹ = ؟', ['۳/۹', '۳/۱۸', '۱۱/۹', '۴/۹'], 0),
    quiz('حاصل جمع زیر کدام است؟\n۱/۳ + ۱/۴ = ؟', ['۲/۷', '۷/۱۲', '۲/۱۲', '۵/۱۲'], 1),
    quiz('حاصل تفریق زیر کدام است؟\n۵/۶ − ۱/۳ = ؟', ['۴/۳', '۴/۶', '۱/۲', '۲/۳'], 2)
  ],
  [
    quiz('حاصل ضرب عدد در کسر کدام است؟\n۴ × ۲/۵ = ؟', ['۶/۵', '۸/۵', '۸/۲۰', '۲/۵'], 1),
    quiz('حاصل ضرب کسر در عدد کدام است؟\n۳/۷ × ۲ = ؟', ['۳/۱۴', '۵/۷', '۶/۷', '۶/۱۴'], 2),
    quiz('حاصل ضرب دو کسر زیر کدام است؟\n۲/۳ × ۳/۵ = ؟', ['۶/۸', '۵/۳', '۲/۵', '۶/۱۵'], 2, 3)
  ]
];
const SKY_QUESTIONS = [
  { ...quiz('حاصل تفریق زیر کدام است؟', ['۱۲ ساعت و ۲۱ دقیقه و ۴۰ ثانیه', '۱۲ ساعت و ۲۰ دقیقه و ۲۰ ثانیه', '۱۲ ساعت و ۲۰ دقیقه و ۴۰ ثانیه', '۱۱ ساعت و ۲۰ دقیقه و ۴۰ ثانیه'], 2),
    sideImage: true, questionImage: 'assets/quiz/observatory-subtraction.webp', imageAlt: '۱۵ ساعت و ۴۱ دقیقه و ۲۸ ثانیه منهای ۳ ساعت و ۲۰ دقیقه و ۴۸ ثانیه',
    hint: 'برای کم کردن ثانیه‌ها، یک دقیقه را به ۶۰ ثانیه تبدیل کن.' },
  { ...quiz('جاهای خالی الگو را کامل کن. گزینه‌ها از چپ به راست خوانده می‌شوند.', ['۱۶، ۲۵، ۳۶، ۴۹', '۱۲، ۱۵، ۱۸، ۲۱', '۱۶، ۲۳، ۳۰، ۳۷', '۱۶، ۲۵، ۳۵، ۴۸'], 0),
    questionImage: 'assets/quiz/observatory-pattern.webp', imageAlt: 'از چپ به راست: ۱، ۴، ۹ و چهار جای خالی', ltrOptions: true,
    hint: 'اختلاف دو عدد اول ۳ و اختلاف دو عدد بعدی ۵ است. اختلاف‌ها چطور تغییر می‌کنند؟' },
  { ...quiz('حاصل ضرب ۴۵۰ در ۱۰۰ چند می‌شود؟', ['۴٬۵۰۰', '۴۵۰٬۰۰۰', '۵۵۰', '۴۵٬۰۰۰'], 3),
    hint: 'در ضرب در ۱۰۰، هر رقم دو مرتبه به سمت چپ جابه‌جا می‌شود.' }
];
const CHEST_QUESTIONS = [
  quiz('حاصل تقسیم زیر کدام است؟\n۷ ÷ ۲ = ؟', ['۲', '۳', '۳ و ۱/۲', '۴'], 2),
  quiz('حاصل تقسیم کسر بر عدد کدام است؟\n۳/۴ ÷ ۳ = ؟', ['۳/۴', '۳/۱۲', '۹/۴', '۱/۴'], 1, 3),
  quiz('حاصل ضرب دو کسر زیر کدام است؟\n۳/۴ × ۲/۵ = ؟', ['۵/۹', '۶/۲۰', '۵/۲۰', '۶/۹'], 1)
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

// End of the road from the east bridge bank into the mountains.
const GATE_POSITION = { x: 68, z: 32 };
const STAR_KEY = 'quests.mahtab.star';

const MESSAGES = Object.freeze({
  start: 'حالا وقتشه راز گنج رو کشف کنی! به نقشه نگاه کن و سنگ‌های جادویی و صندوق‌ها رو پیدا کن.',
  stoneNear: 'برای از بین بردن طلسم این سنگ، باید معماهاش رو حل کنی!',
  spell1: 'طلسم اول شکسته شد!',
  spell2: 'طلسم دوم شکسته شد!',
  spellDone: 'طلسم سنگ جادویی کاملاً شکسته شد!',
  chestLocked: 'این صندوق قفله! سنگ‌های جادویی رو پیدا کن، معماهاشون رو حل کن و کلید رو به دست بیار.',
  gate: 'دروازه قدیمی خراب شده برای ورود به آن به الماس های داخل صندوقچه نیاز داری',
  gateReady: 'هر سه الماس را داری؛ حالا دروازه را باز کن.'
});

const STONE_COLORS = [0x38e1ff, 0xc084fc, 0x4ade80];
const STONE_CSS = ['#38e1ff', '#c084fc', '#4ade80'];

const INTERACT_RADIUS = 4.2;
const MESSAGE_RADIUS = 6.5;

function addMesh(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

const KEY_SVG =
  '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">' +
  '<path d="M14.5 2a7 7 0 0 0-6.9 8.2L2 15.8V22h6.2v-4h4v-4h3.1A7 7 0 1 0 14.5 2zm0 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" ' +
  'fill="#fbbf24" stroke="#92400e" stroke-width="0.7"/></svg>';

export class TreasureQuest {
  constructor(scene, checkpoint) {
    this.scene = scene;
    this.engine = scene.engine;
    this.state = scene.engine?.state;
    this.keys = 0;
    this.openedCount = 0;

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
    const params = new URLSearchParams(window.location.search);
    if (window.location.pathname.endsWith('/gate-test.html') ||
        (params.get('testQuest') === '2' && params.get('gateTest') === '1')) {
      const allDiamonds = params.get('diamonds') === '3';
      this.keys = allDiamonds ? 0 : 1;
      for (const stone of this.stones) {
        stone.solved = true;
        stone.root.visible = false;
      }
      for (const chest of allDiamonds ? this.chests : this.chests.slice(0, 2)) {
        chest.opened = true;
        chest.root.visible = false;
        this.openedCount += 1;
      }
    }
    if (checkpoint?.stage === 'diamonds' || checkpoint?.stage === 'night') {
      this.keys = checkpoint.keys;
      this.openedCount = this.chests.length;
      for (const chest of this.chests) {
        chest.opened = true;
        chest.root.visible = false;
      }
      this.stones.forEach((stone, index) => {
        stone.solved = checkpoint.stones.includes(index);
        stone.root.visible = !stone.solved;
      });
      this.gate.opened = checkpoint.stage === 'night';
    }
    this._buildUi();
    this._refreshKeyHud();
  }

  start() {
    if (this.disposed || this.active) return;
    if (this._getState(STAR_KEY, false)) {
      this._activate(false);
    }
  }

  // ---------- وضعیت همین اجرا ----------
  _getState(key, fallback) {
    return this.state && typeof this.state.get === 'function' ? this.state.get(key, fallback) : fallback;
  }

  _setState(key, value) {
    if (this.state && typeof this.state.set === 'function') this.state.set(key, value);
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
      const carved = new THREE.MeshStandardMaterial({ color: 0x38464a, roughness: 0.88, flatShading: true });
      addMesh(stone, new THREE.CylinderGeometry(1.45, 1.69, 0.23, 8), carved, 0, 0.77, 0);
      const shardGeo = new THREE.OctahedronGeometry(0.45);
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 2 / 5;
        const shard = addMesh(stone, shardGeo, crystal.material, Math.cos(a)*1.2, 1.04, Math.sin(a)*1.2);
        shard.scale.y = 1.45 + (j % 3) * 0.3;
        shard.rotation.set(Math.sin(a)*0.37, a, -Math.cos(a)*0.37);
      }

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.09, 10, 40),
        new THREE.MeshStandardMaterial({ color: STONE_COLORS[i], emissive: STONE_COLORS[i], emissiveIntensity: 0.9 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.12;
      stone.add(ring);
      const runeGeo = new THREE.BoxGeometry(0.11, 0.32, 0.09);
      for (let j = 0; j < 8; j++) {
        const a = (j + 0.5) * Math.PI / 4;
        const rune = addMesh(stone, runeGeo, ring.material, Math.sin(a)*1.82, 0.39, Math.cos(a)*1.82);
        rune.rotation.set(-0.5, a, j % 2 ? 0.4 : -0.4, 'YXZ');
      }

      const light = new THREE.PointLight(STONE_COLORS[i], 14, 11, 1.8);
      light.position.y = 2;
      stone.add(light);

      group.add(stone);
      this.stones.push({ index: i, ...pos, root: stone, crystal, ring, solved: false });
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
      const darkWood = new THREE.MeshStandardMaterial({ color: 0x4a2314, roughness: 0.9 });
      const lid = addMesh(lidPivot, new THREE.CylinderGeometry(0.65, 0.65, 1.95, 10, 1, false, 0, Math.PI), wood, 0, 0, 0.62);
      lid.rotation.z = Math.PI / 2;
      chest.add(lidPivot);
      for (const x of [-0.68, 0.68]) {
        const strap = addMesh(lidPivot, new THREE.CylinderGeometry(0.68, 0.68, 0.16, 10, 1, true, 0, Math.PI), gold, x, 0, 0.62);
        strap.rotation.z = Math.PI / 2;
        for (const z of [-0.64, 0.64]) {
          addMesh(chest, new THREE.BoxGeometry(0.16, 1.04, 0.07), gold, x, 0.55, z);
          for (const y of [0.21, 0.85]) addMesh(chest, new THREE.SphereGeometry(0.055, 6, 4), gold, x, y, z + Math.sign(z)*0.04);
        }
      }
      for (const y of [0.32, 0.60, 0.86]) {
        for (const z of [-0.63, 0.63]) addMesh(chest, new THREE.BoxGeometry(1.88, 0.035, 0.018), darkWood, 0, y, z);
      }
      addMesh(chest, new THREE.CylinderGeometry(0.23, 0.23, 0.12, 8), gold, 0, 0.94, 0.69).rotation.x = Math.PI / 2;
      addMesh(chest, new THREE.BoxGeometry(0.075, 0.16, 0.028), darkWood, 0, 0.94, 0.76);

      group.add(chest);
      this.chests.push({
        index: i, ...pos, root: chest, lidPivot,
        opened: false
      });
    });

    // دروازهٔ جادویی — فعلاً بسته است و چیزی پشتش نیست
    const gy = groundHeight(GATE_POSITION.x, GATE_POSITION.z);
    const gate = new THREE.Group();
    gate.position.set(GATE_POSITION.x, gy, GATE_POSITION.z);
    gate.rotation.y = Math.atan2(-11, -9);
    const oldStone = [0x53465f, 0x696073, 0x7f7386].map(color =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.89, flatShading: true }));
    const bronze = new THREE.MeshStandardMaterial({ color: 0xa57a48, roughness: 0.49, metalness: 0.35 });

    const block = new THREE.BoxGeometry(1.05, 0.53, 1.12);
    for (const x of [-2.1, 2.1]) {
      addMesh(gate, new THREE.BoxGeometry(1.65, 0.55, 1.55), oldStone[0], x, 0.16, 0);
      for (let j = 0; j < 6; j++) {
        const brick = addMesh(gate, block, oldStone[j % 3], x, 0.63 + j * 0.55, 0);
        brick.rotation.y = (j % 2 ? -1 : 1) * 0.04;
      }
      addMesh(gate, new THREE.BoxGeometry(1.16, 0.22, 1.22), bronze, x, 3.45, 0);
    }
    for (let j = 0; j <= 10; j++) {
      const a = j * Math.PI / 10;
      const brick = addMesh(gate, block, oldStone[j % 3], 2.1*Math.cos(a), 3.5 + 2.1*Math.sin(a), 0);
      brick.rotation.z = a;
      if (j === 5) brick.scale.set(1.35, 1.16, 1.17);
    }
    const door = new THREE.Group();
    gate.add(door);
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x392643, roughness: 0.82 });
    for (let j = -4; j <= 4; j++) {
      const x = j * 0.36;
      const h = 3.45 + Math.sqrt(1.67**2 - x*x);
      addMesh(door, new THREE.BoxGeometry(0.35, h, 0.27), doorMat, x, h/2, 0);
    }
    for (const y of [0.7, 2.9]) addMesh(door, new THREE.BoxGeometry(3.46, 0.13, 0.37), bronze, 0, y, 0);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.7, 0.16, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 1.1 })
    );
    ring.position.set(0, 2.9, 0.32);
    door.add(ring);

    const veil = new THREE.Mesh(
      new THREE.CircleGeometry(1.6, 40),
      new THREE.MeshBasicMaterial({ color: 0x7e22ce, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    veil.position.set(0, 2.9, 0.30);
    door.add(veil);

    const crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.5, 0),
      new THREE.MeshStandardMaterial({ color: 0xd8b4fe, emissive: 0xa855f7, emissiveIntensity: 1.2 })
    );
    crystal.position.y = 6.15;
    gate.add(crystal);

    const sockets = [1.08, 0, -1.08].map(x => {
      const slot = addMesh(door, new THREE.BoxGeometry(.49, .49, .09), bronze, x, 2.9, .55);
      slot.rotation.z = Math.PI / 4;
      const inset = addMesh(door, new THREE.BoxGeometry(.37, .37, .08), doorMat, x, 2.9, .61);
      inset.rotation.z = Math.PI / 4;
      const gem = addMesh(door, new THREE.OctahedronGeometry(.29), new THREE.MeshStandardMaterial({
        color: 0x9af7ff, emissive: 0x22bbff, emissiveIntensity: 1.5, roughness: .22
      }), x, 2.9, .79);
      gem.visible = false;
      return gem;
    });
    const portal = addMesh(gate, new THREE.PlaneGeometry(3.3, 5.1), new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p; uniform float time;
        void main(){float r=length(p); if(r>1.) discard;
          float a=atan(p.y,p.x); float edge=pow(r,6.);
          float wave=pow(.5+.5*sin(5.*a+22.*r-time*3.),4.);
          vec3 color=vec3(.012,.006,.035)+vec3(.26,.11,.7)*edge*(.4+wave);
          color+=vec3(.22,.7,1.)*smoothstep(.94,1.,r)*.75;
          gl_FragColor=vec4(color,1.);
        }`
    }), 0, 2.55, -.27);
    portal.visible = false;
    group.add(gate);
    this.gate = { ...GATE_POSITION, root: gate, ring, crystal, door, sockets, portal, opened: false };

  }

  // ---------- رابط کاربری ----------
  _buildUi() {
    this.hud = new QuestHud();

    this.keyHud = document.createElement('div');
    this.keyHud.className = 'elven-wallet-items';
    this.keyHud.innerHTML = `<span aria-label="کلید">${KEY_SVG}<b></b></span><span aria-label="الماس">💎 <b></b></span>`;
    [this._keyCountEl, this._diamondCountEl] = this.keyHud.querySelectorAll('b');

    this.interactBtn = document.createElement('button');
    this.interactBtn.type = 'button';
    this.interactBtn.className = 'elven-interact-btn';
    this.interactBtn.textContent = 'تعامل';
    this.interactBtn.hidden = true;
    this.interactBtn.addEventListener('click', () => this._onInteract());
    document.body.appendChild(this.interactBtn);
  }

  _refreshKeyHud() {
    if (!this.active) return;
    starBar(this.state).append(this.keyHud);
    this._keyCountEl.textContent = this.keys.toLocaleString('fa-IR');
    this._diamondCountEl.textContent = (this.gate?.opened ? 0 : this.openedCount).toLocaleString('fa-IR');
  }

  _activate(announce) {
    if (this.active || this.disposed) return;
    this.active = true;
    this.scene.mahtabQuest?.hud?.hide();
    this.scene.mahtabQuest?.minimap?.hide();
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
      this.hud.showQuest(MESSAGES.start);
    } else {
      this.hud.setObjective(this.openedCount >= 3 ? MESSAGES.gateReady : this.keys > 0 ? 'صندوق باقی‌مانده را روی نقشه پیدا کن' : 'سنگ جادویی پیدا کن و کلید بگیر');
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
      if (this.gate.portal.visible) this.gate.portal.material.uniforms.time.value += dt;
    }
    if (this._gateMotion) {
      const motion = this._gateMotion;
      motion.t = Math.min(1, motion.t + dt / motion.duration);
      motion.step(motion.t);
      if (motion.t === 1) {
        this._gateMotion = null;
        motion.resolve();
      }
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
        if (this.keys <= 0) this.hud.showQuest(MESSAGES.chestLocked);
      }
      if (d <= INTERACT_RADIUS) near = { type: 'chest', item: c };
    }
    if (this.gate && !this.gate.opened) {
      const d = Math.hypot(player.x - this.gate.x, player.z - this.gate.z);
      if (d <= MESSAGE_RADIUS && this._msgKey !== 'gate') {
        this._msgKey = 'gate';
        this.hud.showQuest(this.openedCount >= 3 ? MESSAGES.gateReady : MESSAGES.gate);
      } else if (d > MESSAGE_RADIUS && this._msgKey === 'gate') {
        this._msgKey = null;
      }
      if (d <= INTERACT_RADIUS && this.openedCount >= 3) near = { type: 'gate' };
    }
    if (!near && this._msgKey !== 'gate') this._msgKey = null;

    this._near = near;
    this.interactBtn.textContent = near?.type === 'gate' ? 'باز کردن دروازه' : 'تعامل';
    this.interactBtn.hidden = !near;
  }

  _onInteract() {
    if (!this._near || this.locked || this.disposed) return;
    if (this._near.type === 'stone') {
      this._startStoneChallenge(this._near.item);
    } else if (this._near.type === 'chest') {
      this._openChest(this._near.item);
    } else if (this._near.type === 'gate' && this.openedCount >= 3 && !this.gate.opened) {
      this._openGate();
    }
  }

  _enterObservatory() {
    if (this.disposed || this._observatory) return;
    this._setLocked(true);
    this.interactBtn.hidden = true;
    this._observatory = showSilentObservatory((part, parent) =>
      this._askQuestion({ ...SKY_QUESTIONS[part], parent, continuousMusic: true }, 'معمای نقشهٔ ستاره‌ای'), () => {
      this._observatory = null;
      this.scene.startNightReturn(this);
    });
  }

  // ---------- چالش سنگ ----------
  async _startStoneChallenge(stone) {
    this._setLocked(true);
    this.interactBtn.hidden = true;

    const questions = STONE_QUESTIONS[stone.index] || [];
    const afterMessages = [MESSAGES.spell1, MESSAGES.spell2, MESSAGES.spellDone];

    this._endStoneMusic = startRiddleMusic();
    for (let i = 0; i < questions.length; i += 1) {
      if (this.disposed) return;
      const ok = await this._askQuestion({ ...questions[i], hint: STONE_HINTS[stone.index][i], continuousMusic: true });
      if (this.disposed) return;
      if (!ok) break;
      this.hud.showQuest(afterMessages[i] || '', { banner: true });
      if (i < questions.length - 1) await this._wait(1400);
    }

    if (this.disposed) return;

    this._endStoneMusic?.();
    this._endStoneMusic = null;
    stone.solved = true;
    this.keys += 1;

    stone.root.visible = false;
    this._refreshMarkers();
    this._refreshKeyHud();
    this._showReward('key');
    this.hud.setObjective('کلید را گرفتی! حالا یک صندوق باز کن');
  }

  _wait(ms) {
    return new Promise((resolve) => {
      const t = window.setTimeout(resolve, ms);
      this._timers.push(t);
    });
  }

  _askQuestion(q, label = 'معمای سنگ جادویی') {
    return new Promise((resolve) => {
      this._panel = new MathQuestionPanel({
        ...q,
        state: this.state,
        label,
        textbook: true,
        onAnswer: (correct) => {
          this._panel?.dispose();
          this._panel = null;
          resolve(correct);
        }
      });
      this._panel.show();
    });
  }

  // ---------- صندوق ----------
  async _openChest(chest) {
    if (this.keys <= 0) {
      this.hud.showQuest(MESSAGES.chestLocked);
      return;
    }
    this._setLocked(true);
    this.interactBtn.hidden = true;
    const correct = await this._askQuestion({ ...CHEST_QUESTIONS[chest.index], hint: CHEST_HINTS[chest.index] }, 'معمای صندوقچه');
    if (this.disposed) return;
    if (!correct) {
      this._setLocked(false);
      return;
    }
    this.keys -= 1;
    this.openedCount += 1;
    chest.opened = true;

    chest.lidPivot.rotation.x = -1.9;
    this._later(() => { chest.root.visible = false; }, 900);

    this._refreshMarkers();
    this._refreshKeyHud();
    if (this.openedCount === 3) this.scene.saveCheckpoint('diamonds');
    this._showReward('diamond', this.openedCount === 3 ? () => this._previewGate() : null);

    this.interactBtn.hidden = true;
    this._near = null;
    this.hud.setObjective(
      this.openedCount >= 3 ? MESSAGES.gateReady : 'یک الماس گرفتی! صندوق بعدی کجاست؟'
    );
  }

  async _gateCamera(action, overview = false) {
    const { cameraRig: rig } = this.scene;
    const { root } = this.gate;
    const from = rig.camera.position.clone();
    const originalLook = rig.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(6).add(from);
    const controller = rig.controller;
    const front = root.localToWorld(new THREE.Vector3(0, 3.2, 12.5));
    const target = root.localToWorld(new THREE.Vector3(0, 2.9, 0));
    rig.setController(null);
    try {
      if (overview) {
        const lift = from.clone(); lift.y += 6;
        if (!await rig.transitionTo({ position: lift, lookAt: originalLook, duration: .55 }) || this.disposed) return;
        const high = front.clone(); high.y += 7;
        if (!await rig.transitionTo({ position: high, lookAt: target, duration: 1.15 }) || this.disposed) return;
      }
      if (!await rig.transitionTo({ position: front, lookAt: target, duration: overview ? .48 : .75 }) || this.disposed) return;
      await action();
      if (!this.disposed) await rig.transitionTo({ position: from, lookAt: originalLook, duration: .85 });
    } finally {
      if (!this.disposed) {
        rig.setController(controller);
        if (!this._observatory) this._setLocked(false);
      }
    }
  }

  _previewGate() {
    return this._gateCamera(() => this._wait(2000), true);
  }

  _animateGate(duration, step) {
    return new Promise(resolve => { this._gateMotion = { t: 0, duration, step, resolve }; });
  }

  async _openGate() {
    this._setLocked(true);
    this.interactBtn.hidden = true;
    this._near = null;
    await this._gateCamera(async () => {
      const { sockets, door, portal } = this.gate;
      for (const gem of sockets) {
        if (this.disposed) return;
        gem.visible = true;
        await this._animateGate(.65, t => {
          gem.position.z = .79 + 3 * (1 - t) ** 2;
          gem.position.y = 2.9 + Math.sin(t * Math.PI) * .75;
          gem.rotation.y = t * Math.PI * 2;
          gem.scale.setScalar(1 + .55 * (1 - t));
        });
      }
      if (this.disposed) return;
      portal.visible = true;
      playVictory();
      await this._animateGate(1.25, t => { door.scale.y = Math.cos(t * Math.PI / 2); });
      if (this.disposed) return;
      door.visible = false;
      this.gate.opened = true;
      this._refreshKeyHud();
      this._enterObservatory();
      await this._wait(750); // Fade to black before the camera returns to the player.
    });
  }

  _showReward(kind, after = null) {
    this._removeReward = showReward(kind);
    playVictory();
    this._later(() => {
      this._removeReward?.();
      this._removeReward = null;
      if (after) after();
      else this._setLocked(false);
    }, 2600);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const t of this._timers) window.clearTimeout(t);
    this._gateMotion?.resolve();
    this._gateMotion = null;
    this._removeReward?.();
    this._endStoneMusic?.();
    this._panel?.dispose();
    this._observatory?.();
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
