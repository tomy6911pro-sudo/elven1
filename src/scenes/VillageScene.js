import * as THREE from 'three';
import { BaseScene } from './BaseScene.js';
import { paint } from '../core/Async.js';
import { CONFIG } from '../config.js';
import { Atmosphere } from '../world/Atmosphere.js';
import { createRng } from '../world/Random.js';
import { createVillageMaterials } from '../world/village/VillageMaterials.js';
import {
  createTerrain,
  createFarMountains
} from '../world/village/VillageTerrain.js';
import { createRiver } from '../world/village/River.js';
import { buildHouses } from '../world/village/Houses.js';
import { buildBridge } from '../world/village/Bridge.js';
import { buildProps } from '../world/village/Props.js';
import { createVegetation } from '../world/village/VillageVegetation.js';
import {
  setSpurs,
  nearestPathPoint
} from '../world/village/VillageMap.js';
import { Collision } from '../player/Collision.js';
import { PlayerController } from '../player/PlayerController.js';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera.js';
import { TouchControls } from '../input/TouchControls.js';
import { PerformanceGovernor } from '../graphics/PerformanceGovernor.js';
import { IntroCinematic } from '../cinematics/IntroCinematic.js';
import { FirstVillageQuest } from '../quests/FirstVillageQuest.js';
import { MahtabQuest } from '../quests/MahtabQuest.js';
import { NightReturn } from '../cinematics/NightReturn.js';
import { saveCheckpoint } from '../core/Checkpoint.js';
import { TreasureQuest } from '../quests/TreasureQuest.js';
import { backgroundMusic } from '../audio/BackgroundMusic.js';

const SPAWN = {
  x: 5.2,
  z: 19.5,
  heading: Math.PI * 0.95,
  yaw: 0.55
};

const ZERO_STICK = Object.freeze({
  x: 0,
  y: 0,
  mag: 0
});

const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _target = new THREE.Vector3();

export class VillageScene extends BaseScene {
  staticShadows = false;

  constructor(engine) {
    super(engine, 'Village of Elven');

    this.collision = new Collision(8);
    this._shadowHalf = 34;

    this.controls = null;
    this.intro = null;
    this.firstQuest = null;
    this.mahtabQuest = null;
    this.treasureQuest = null;
    this.houseDoors = [];

    this._storyCompleteHandler = null;
    this._storyCompleteReceived = false;
    this._sceneEntered = false;

  }

  async load(report) {
    const renderer = this.engine.renderer.three;
    const materials = this.M = createVillageMaterials();
    const rng = createRng(20260611);
    const scene = this.scene;

    this._prevTone = [
      renderer.toneMapping,
      renderer.toneMappingExposure
    ];

    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;

    let houses = null;

    const mesh = (
      geometry,
      material,
      {
        cast = true,
        receive = true,
        name = ''
      } = {}
    ) => {
      const object = new THREE.Mesh(geometry, material);

      object.castShadow = cast;
      object.receiveShadow = receive;
      object.name = name;

      scene.add(object);
      return object;
    };

    const steps = [
      [
        'ساخت آسمان و نور',
        () => {
          const atmosphere = this.atmosphere =
            new Atmosphere(renderer, scene, {
              sunElevation: 44,
              sunAzimuth: 225,
              fogDensity: 0.0046
            });

          atmosphere.build();

          const uniforms = atmosphere.uniforms;

          uniforms.uZenith.value.set(0x3b82d6);
          uniforms.uMid.value.set(0x86c3f0);
          uniforms.uHorizon.value.set(0xdcebee);
          uniforms.uSunColor.value.set(0xfff0d0);

          scene.fog.color.set(0xd2e6ea);

          atmosphere.sun.color.set(0xfff0d6);
          atmosphere.sun.intensity = 3.3;

          atmosphere.hemi.color.set(0xbfe3ff);
          atmosphere.hemi.groundColor.set(0x7fa04a);
          atmosphere.hemi.intensity = 1.05;

          atmosphere.rebuildEnvironment();
          scene.environmentIntensity = 0.55;

          const shadow = atmosphere.sun.shadow;

          shadow.camera.far = 320;
          shadow.bias = -0.0005;
          shadow.normalBias = 0.06;
        }
      ],
      [
        'برپایی خانه‌ها',
        () => {
          houses = buildHouses(rng);
          this.houseDoors = houses.doors;

          houses.colliders.forEach((collider) => {
            this.collision.add(collider);
          });

          setSpurs(
            houses.doors
              .map((door) => {
                const point = nearestPathPoint(
                  door.x,
                  door.z
                );

                return point
                  ? [
                      door.x,
                      door.z,
                      point[0],
                      point[1]
                    ]
                  : null;
              })
              .filter(Boolean)
          );
        }
      ],
      [
        'شکل‌دادن زمین و کوهستان',
        () => {
          scene.add(
            createTerrain(materials.terrain),
            createFarMountains(materials.solid)
          );
        }
      ],
      [
        'جاری‌کردن رودخانه و آبشار',
        () => {
          this.river = createRiver();
          scene.add(this.river.mesh);
        }
      ],
      [
        'ساخت خانه‌ها و پل',
        () => {
          mesh(houses.solid, materials.solid, {
            name: 'Houses'
          });

          mesh(houses.glow, materials.glow, {
            cast: false,
            receive: false,
            name: 'WindowGlow'
          }).visible = false;

          const bridge = buildBridge(rng);

          mesh(bridge.geometry, materials.solid, {
            name: 'Bridge'
          });

          bridge.colliders.forEach((collider) => {
            this.collision.add(collider);
          });
        }
      ],
      [
        'چیدن بشکه‌ها، گاری و حصارها',
        () => {
          const props = buildProps(rng, houses.doors);
          this.nightLampPositions = props.lampPositions;

          mesh(props.solid, materials.solid, {
            name: 'Props'
          });

          mesh(props.glow, materials.glow, {
            cast: false,
            receive: false,
            name: 'LampGlow'
          }).visible = false;

          props.colliders.forEach((collider) => {
            this.collision.add(collider);
          });
        }
      ],
      [
        'کاشت جنگل، علف و گل',
        () => {
          this.veg = createVegetation({
            rng,
            M: materials,
            collision: this.collision,
            flowerSpots: houses.flowerSpots
          });

          scene.add(this.veg.group);
        }
      ],
      [
        'آماده‌سازی آرِن',
        () => {
          this.player = new PlayerController(
            this.collision,
            CONFIG.player
          );

          scene.add(this.player.object);

          this.input = {
            consumeLook: () => ({ x: 0, y: 0 }),
            consumeZoom: () => 0
          };

          this.tpc = new ThirdPersonCamera({
            collision: this.collision,
            getTarget: () => this.player.position,
            getHeading: () => this.player.heading,
            getSpeed: () => this.player.speed,
            cfg: CONFIG.cameraRig,
            input: this.input,
          });

          this.player.teleport(
            SPAWN.x,
            SPAWN.z,
            SPAWN.heading
          );

          this.tpc.setAngles(
            SPAWN.yaw,
            CONFIG.cameraRig.pitch
          );
        }
      ]
    ];

    for (let index = 0; index < steps.length; index += 1) {
      report(
        index / steps.length,
        steps[index][0]
      );

      await paint();
      steps[index][1]();
    }

    report(.94, 'در حال آماده‌سازی آرن…');
    let modelWait;
    try {
      await Promise.race([
        this.player.model.ready,
        new Promise(resolve => { modelWait = setTimeout(resolve, 12000); })
      ]);
    } finally {
      clearTimeout(modelWait);
    }
    report(1, 'دهکده آماده است');
  }

  enter() {
    this._sceneEntered = true;
    this._storyCompleteReceived = false;

    this.controls = new TouchControls(this.engine, {
      sensitivity: CONFIG.cameraRig.sensitivity
    });

    this.tpc.input = this.controls;
    this.cameraRig.setController(this.tpc);

    this.cameraRig.update(0.016);

    this.cameraRig.moveTo(
      this.cameraRig.position,
      { immediate: true }
    );

    this.cameraRig.lookAt(
      this.cameraRig.lookTarget,
      { immediate: true }
    );

    this.intro = new IntroCinematic(
      this,
      CONFIG.introCinematic
    );

    this.firstQuest = new FirstVillageQuest(this, {
      houseId: CONFIG.firstVillageQuest.arenHouseId,
      audio: CONFIG.firstVillageQuest.audio
    });

    this.mahtabQuest = null;
    this.treasureQuest = null;

    this.controls.releaseAll();

    if (this.controls.root) {
      this.controls.root.hidden = true;
      this.controls.root.style.pointerEvents = 'none';
      this.controls.root.setAttribute(
        'aria-hidden',
        'true'
      );
    }

    // موزیک دهکده عمداً همین‌جا پخش نمی‌شود: صفحهٔ روایت (MainMenu) خودش همین آهنگ را پخش می‌کند و
    // موقع پایان روایت آن را محو می‌کند. پخش دوباره اینجا باعث پخش هم‌زمان دو نسخه می‌شد.

    const testTreasure = window.location.pathname.endsWith('/gate-test.html') ||
      new URLSearchParams(window.location.search).get('testQuest') === '2';
    this._storyCompleteHandler = () => {
      if (
        this._storyCompleteReceived ||
        !this._sceneEntered
      ) {
        return;
      }

      this._storyCompleteReceived = true;

      const checkpoint = window.__elvenCheckpoint;
      delete window.__elvenCheckpoint;
      if (checkpoint && !testTreasure) {
        this._resumeCheckpoint(checkpoint);
        return;
      }

      if (testTreasure) {
        const root = this.controls?.root;
        if (root) {
          root.hidden = false;
          root.style.pointerEvents = '';
          root.removeAttribute('aria-hidden');
        }
        this.engine.state.set('quests.mahtab.star', true);
        this._startTreasureQuest();
        this._playVillageMusic();
        if (window.location.pathname.endsWith('/gate-test.html') &&
            new URLSearchParams(window.location.search).get('afterGate') === '1') {
          const quest = this.treasureQuest;
          if (quest?.gate) {
            this.player.teleport(quest.gate.x - 3, quest.gate.z - 3);
            quest._setLocked(true);
            this.startNightReturn(quest);
          }
        }
        return;
      }

      this.intro.start()
        .then((completed) => {
          if (!this._sceneEntered) return;
          if (completed) this.saveCheckpoint('intro');
          this.firstQuest?.start();
          this._startMahtabQuest();
          this._startTreasureQuest();
          // اطمینان از استمرار پخش موزیک بعد از اتمام اینترو
          this._playVillageMusic();
        })
        .catch((error) => {
          console.error('[ELVEN] Intro cinematic failed:', error);

          if (this._sceneEntered) {
            this.firstQuest?.start();
            this._startMahtabQuest();
            this._startTreasureQuest();
            this._playVillageMusic();
          }
        });
    };

    window.addEventListener(
      'elven:story-complete',
      this._storyCompleteHandler,
      { once: true }
    );

    const skipStory = window.location.pathname.endsWith('/gate-test.html') ||
      new URLSearchParams(window.location.search)
        .get('skipStory') === '1';

    /*
     * Without the narrator page (no menu in the page at all, or a menu that already finished before this
     * scene entered) nothing would ever dispatch "elven:story-complete" and the player would be locked in
     * place with hidden controls. Start the scene directly in that case.
     */
    const menuMissing =
      !document.getElementById('elven-main-menu');

    if (skipStory || menuMissing || window.__elvenStoryDone === true) {
      window.setTimeout(
        this._storyCompleteHandler,
        100
      );
    }

    if (!this.engine.governor) {
      this.engine.governor = this.engine.addSystem(
        new PerformanceGovernor()
      );
    }

    if (this.engine.debugEnabled) {
      window.__village = this;
      window.__intro = this.intro;
    }
  }

  _playVillageMusic() {
    if (!this._sceneEntered) return;

    // موزیک دهکده از src/audio/BackgroundMusic.js می‌آید تا سینماتیک‌ها بتوانند هنگام دیالوگ کمش کنند.
    backgroundMusic.play();
  }

  _startMahtabQuest() {
    if (this.mahtabQuest || !this.firstQuest) return;

    // سینی غذا بعد از سینماتیک سامن به آرِن وصل می‌شود
    const tryStart = () => {
      if (!this._sceneEntered) return;

      const tray = this.firstQuest?.tray;
      const hasTray = this.engine.state.get('inventory.foodTray', false);

      if (!hasTray || !tray) {
        window.setTimeout(tryStart, 400);
        return;
      }

      this.mahtabQuest = new MahtabQuest(this, {
        audio: CONFIG.mahtabQuest?.audio ?? {},
        tray,
        samen: this.firstQuest?.samen ?? null
      });

      this.mahtabQuest.start();
    };

    tryStart();
  }

  saveCheckpoint(stage) {
    saveCheckpoint(stage, this.player, ['diamonds', 'night'].includes(stage) ? this.treasureQuest : null);
  }

  _resumeCheckpoint(checkpoint) {
    this.player.teleport(checkpoint.x, checkpoint.z, checkpoint.heading);
    this.cameraRig.setController(this.tpc);
    const root = this.controls?.root;
    if (root) {
      root.hidden = false;
      root.style.pointerEvents = '';
      root.removeAttribute('aria-hidden');
    }
    if (checkpoint.stage === 'intro') {
      this.firstQuest.start();
      this._startMahtabQuest();
    } else {
      this.engine.state.set('quests.mahtab.star', true);
    }
    this._startTreasureQuest(checkpoint);
    if (checkpoint.stage === 'night') this.startNightReturn(this.treasureQuest, true);
    else this._playVillageMusic();
  }

  startNightReturn(quest, resumed = false) {
    this.nightReturn ??= new NightReturn(this, quest, resumed);
  }

  _startTreasureQuest(checkpoint) {
    if (this.treasureQuest) return;
    this.treasureQuest = new TreasureQuest(this, checkpoint);
    this.treasureQuest.start();
  }

  exit() {
    this._sceneEntered = false;

    if (this._storyCompleteHandler) {
      window.removeEventListener(
        'elven:story-complete',
        this._storyCompleteHandler
      );

      this._storyCompleteHandler = null;
    }

    // متوقف کردن موزیک دهکده هنگام خروج
    backgroundMusic.stop();

    this.firstQuest?.dispose();
    this.firstQuest = null;

    this.mahtabQuest?.dispose();
    this.mahtabQuest = null;

    this.treasureQuest?.dispose();
    this.treasureQuest = null;

    this.intro?.dispose();
    this.intro = null;

    this.controls?.dispose();
    this.controls = null;

    this.cameraRig.setController(null);
  }

  update(dt, time) {
    if (this.intro?.active) {
      this.intro.update(dt);
    } else if (this.firstQuest?.meeting?.active) {
      this.firstQuest.update(dt);
    } else if (this.mahtabQuest?.cinematic?.active) {
      this.mahtabQuest.update(dt);
    } else {
      const stick = this.controls?.poll() || ZERO_STICK;

      if (!this.treasureQuest?.locked) {
        this.player.update(dt, stick, this.tpc.yaw);
      }

      this.firstQuest?.update(dt);
      this.mahtabQuest?.update(dt);
      this.treasureQuest?.update(dt);
    }

    this.nightReturn?.update(dt);
    this._followSun();

    super.update(dt, time);

    this.atmosphere.update(
      dt,
      time,
      this.camera
    );

    this.river.update(time);
    this.veg.update(time);
  }

  _followSun() {
    const atmosphere = this.atmosphere;
    const sun = atmosphere.sun;
    const sunDirection = atmosphere.sunDir;
    const playerPosition = this.player.position;

    const texel =
      (2 * this._shadowHalf) /
      (sun.shadow.mapSize.x || 1024);

    _right
      .crossVectors(
        _up.set(0, 1, 0),
        sunDirection
      )
      .normalize();

    _up
      .crossVectors(
        sunDirection,
        _right
      )
      .normalize();

    const projectedX =
      Math.round(
        playerPosition.dot(_right) / texel
      ) * texel;

    const projectedY =
      Math.round(
        playerPosition.dot(_up) / texel
      ) * texel;

    _target
      .copy(_right)
      .multiplyScalar(projectedX)
      .addScaledVector(_up, projectedY)
      .addScaledVector(
        sunDirection,
        playerPosition.dot(sunDirection)
      );

    sun.target.position.copy(_target);

    sun.position
      .copy(_target)
      .addScaledVector(sunDirection, 130);

    sun.target.updateMatrixWorld();
  }

  onGraphicsChanged(values) {
    super.onGraphicsChanged(values);

    this.atmosphere.applyQuality(values);
    this.veg.setQuality(values);

    this._shadowHalf =
      values.shadows.mapSize >= 2048
        ? 42
        : values.shadows.mapSize >= 1024
          ? 34
          : 28;

    const camera =
      this.atmosphere.sun.shadow.camera;

    camera.left = -this._shadowHalf;
    camera.bottom = -this._shadowHalf;
    camera.right = this._shadowHalf;
    camera.top = this._shadowHalf;

    camera.updateProjectionMatrix();
  }

  onContextRestored() {
    this.atmosphere.rebuildEnvironment();
  }

  dispose() {
    this.nightReturn?.dispose();
    this.nightReturn = null;
    this._sceneEntered = false;

    if (this._storyCompleteHandler) {
      window.removeEventListener(
        'elven:story-complete',
        this._storyCompleteHandler
      );

      this._storyCompleteHandler = null;
    }

    // موزیک دهکده هنگام خروج متوقف می‌شود (src/audio/BackgroundMusic.js)
    backgroundMusic.stop();

    this.firstQuest?.dispose();
    this.firstQuest = null;

    this.mahtabQuest?.dispose();
    this.mahtabQuest = null;

    this.treasureQuest?.dispose();
    this.treasureQuest = null;

    this.intro?.dispose();
    this.intro = null;

    this.controls?.dispose();
    this.controls = null;

    this.player?.dispose();
    this.atmosphere?.dispose();

    const renderer = this.engine.renderer?.three;

    if (renderer && this._prevTone) {
      renderer.toneMapping = this._prevTone[0];
      renderer.toneMappingExposure =
        this._prevTone[1];
    }

    for (const key of Object.keys(this.M ?? {})) {
      this.M[key]?.dispose?.();
    }

    super.dispose();
  }
}
