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
   * Background music level.
   *
   * There is ONE music level for the whole game: the menu slider (#elven-music in index.html) sets a value
   * from 0 to 100, and src/audio/MusicLevel.js turns it into an element volume. Every player — the village
   * bed, the opening cinematic and the narrator page — reads that same value, so what you hear in the menu
   * is what you hear in the village.
   *
   * maxVolume is what the slider's 100% means, and it is deliberately low: the village music is a bed under
   * the voices, not a soundtrack. dialogueDuck is how far it drops while a character speaks, so Samen and
   * Mahtab are always heard above it (src/audio/BackgroundMusic.js does the fading).
   */
  audio: Object.freeze({
    villageMusic: 'assets/audio/village-music.mp3',
    maxVolume: 0.6,
    defaultLevel: 5,
    dialogueDuck: 0.15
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
    // How far the music drops while Aren speaks (the same idea as audio.dialogueDuck).
    // Its own music level is not set here: it uses audio.maxVolume/defaultLevel like everything else.
    duckFactor: 0.15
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
