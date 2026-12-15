// Central, immutable engine configuration.
// Gameplay data does not belong here unless several systems need the same values.

const searchParams =
  typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search)
    : new URLSearchParams();

export const CONFIG = Object.freeze({
  name: 'ELVEN',
  version: '0.5.0-first-quest',

  /*
   * Open the technical test scene with:
   * ?scene=techTest
   */
  initialScene:
    searchParams.get('scene') === 'techTest'
      ? 'techTest'
      : 'village',

  boot: Object.freeze({
    minLoadingMs: 800
  }),

  /*
   * Debug controls:
   * ?debug=1 enables the debug panel.
   * ?debug=0 disables the debug panel.
   */
  debug: Object.freeze({
    allowed: true,
    storageKey: 'elven.debug',
    toggleKey: 'Backquote'
  }),

  /*
   * Override graphics quality with:
   * ?quality=low
   * ?quality=medium
   * ?quality=high
   */
  graphics: Object.freeze({
    defaultPreset: Object.freeze({
      desktop: 'high',
      mobile: 'medium',
      software: 'low'
    }),

    queryParam: 'quality'
  }),

  camera: Object.freeze({
    fov: 55,
    near: 0.3,
    far: 1500
  }),

  player: Object.freeze({
    radius: 0.38,
    walkSpeed: 2.4,
    runSpeed: 5.8,
    accel: 12,
    decel: 16
  }),

  cameraRig: Object.freeze({
    distance: 8.4,
    minDistance: 3.2,
    maxDistance: 13,

    pitch: 0.58,
    minPitch: 0.14,
    maxPitch: 1.16,

    shoulder: 0.32,
    lookHeight: 1.62,

    sensitivity: 2.4,
    invertY: false,

    rotationSmoothing: 12,
    followSmoothing: 14,

    collisionRadius: 0.32,
    sideProbe: 0.55,

    emergencyMinDistance: 0.28,
    groundClearance: 0.55,
    maxPitchBlocked: 1.28,

    snapIn: 24,
    relaxOut: 2.2,

    pitchRiseSmoothing: 13,
    pitchFallSmoothing: 5,
    pitchChangePenalty: 0.65,

    manualHoldSeconds: 2.4,
    autoYawSpeed: 2.2,
    autoFollowMinSpeed: 0.35
  }),

  /*
   * Background music level (fixed, no manual control).
   *
   * Every background-music player — the village bed, the opening cinematic and the narrator page —
   * reads the same fixed level from src/audio/MusicLevel.js: backgroundVolume (30%) normally, and
   * dialogueVolume (15%) while a character speaks (BackgroundMusic/IntroCinematic do the fading),
   * so Samen, Mahtab and Aren are always heard above the music.
   */
  audio: Object.freeze({
    villageMusic: 'assets/audio/village-music.mp3',
    // Fixed levels (no manual slider/button): background music plays at 30%, and
    // ducks to 15% while a character speaks, then returns to 30%.
    backgroundVolume: 0.3,
    dialogueVolume: 0.15
  }),

  /*
   * Opening cinematic audio.
   *
   * Put the files at:
   * assets/audio/aren-intro.mp3
   * assets/audio/intro-music.mp3
   */
  introCinematic: Object.freeze({
    dialoguePath: 'assets/audio/aren-intro.mp3',
    musicPath: 'assets/audio/intro-music.mp3',
    // How far the music drops while Aren speaks (only used when this cinematic gets its own musicVolume).
    duckFactor: 0.5 // backgroundVolume (0.30) x 0.5 = dialogueVolume (0.15)
  }),

  /*
   * First village quest configuration.
   */
  firstVillageQuest: Object.freeze({
    arenHouseId: 'B',

    audio: Object.freeze({
      aren: 'assets/audio/aren_meets_samen.mp3',
      samen: 'assets/audio/samen_food_request.mp3',
      accept: 'assets/audio/aren_accepts_delivery.mp3'
    })
  }),

  /*
   * Mahtab delivery quest configuration.
   */
  mahtabQuest: Object.freeze({
    houseId: 'E',

    audio: Object.freeze({
      greeting: 'assets/audio/mahtab_greeting.mp3',
      challenge: 'assets/audio/mahtab_challenge_intro.mp3',
      question: 'assets/audio/mahtab_question_intro.mp3',
      correct: 'assets/audio/mahtab_correct_answer.mp3'
    })
  }),

  assets: Object.freeze({
    basePath: 'assets/',
    concurrency: 6
  })
});
