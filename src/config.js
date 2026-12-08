// Central, immutable engine configuration. Gameplay data does NOT belong here.
export const CONFIG = Object.freeze({
  name: 'ELVEN',
  version: '0.3.0-phase3',
  // ?scene=techTest opens the old technical test scene.
  initialScene: typeof location !== 'undefined' && new URLSearchParams(location.search).get('scene') === 'techTest' ? 'techTest' : 'village',
  boot: { minLoadingMs: 800 },
  // Debug panel: enabled with ?debug=1 (remembered), disabled with ?debug=0.
  // Set `allowed:false` to strip the capability entirely from a release build.
  debug: { allowed: true, storageKey: 'elven.debug', toggleKey: 'Backquote' },
  // Quality: ?quality=low|medium|high overrides the automatic choice (testing aid).
  graphics: { defaultPreset: { desktop: 'high', mobile: 'medium', software: 'low' }, queryParam: 'quality' },
  camera: { fov: 55, near: 0.3, far: 1500 },
  // Phase 3: locomotion and the over-the-shoulder camera (all tunable here).
  player: { radius: 0.38, walkSpeed: 2.4, runSpeed: 5.8, accel: 12, decel: 16 },
  cameraRig: {
    distance: 8.4, minDistance: 3.2, maxDistance: 13, pitch: 0.58, minPitch: 0.14, maxPitch: 1.16,
    shoulder: 0.32, lookHeight: 1.62, sensitivity: 2.4, invertY: false,
    rotationSmoothing: 12, followSmoothing: 14, collisionRadius: 0.32, sideProbe: 0.55,
    emergencyMinDistance: 0.28, groundClearance: 0.55, maxPitchBlocked: 1.28,
    snapIn: 24, relaxOut: 2.2, pitchRiseSmoothing: 13, pitchFallSmoothing: 5,
    pitchChangePenalty: 0.65, manualHoldSeconds: 2.4, autoYawSpeed: 2.2, autoFollowMinSpeed: 0.35,
  },
  assets: { basePath: 'assets/', concurrency: 6 },
});
