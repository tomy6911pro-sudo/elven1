# Phase 3 — Village of Elven + third-person gameplay (technical notes)

Open `ELVEN.html` (or the hosted `index.html`): the game starts in `VillageScene`. The old test scene is still available at `?scene=techTest`.

## New modules (nothing existing was rewritten)
| Folder | File | Role |
|---|---|---|
| `src/scenes/` | `VillageScene.js` | Composes world + player + camera + controls; shadow-follow; quality hooks |
| `src/world/village/` | `VillageMap.js` | Geography: ground height, river, waterfall, roads, bridge, house sites (single source of truth) |
| | `VillageTerrain.js` | Terrain mesh (vertex-coloured), far mountain ring |
| | `River.js` | River ribbon + waterfall (one shader, fog-aware) |
| | `Houses.js` | 5 half-timbered house designs, individually modelled roof tiles, glowing windows |
| | `Bridge.js`, `Props.js` | Arched footbridge; barrels, cart, fences, lamps, well, hay, logs, signpost |
| | `VillageVegetation.js` | 4 tree species, bushes, grass (wind sway), flowers, pebbles, rocks, reeds, lily pads |
| | `MeshBuilder.js`, `ChunkedInstances.js`, `VillageMaterials.js` | Merge-to-one-mesh builder, cell-culled instancing, shared materials |
| `src/player/` | `Aren.js`, `PlayerController.js`, `Collision.js` | Procedural hero + animation; locomotion; grid collision world with ray test |
| `src/camera/` | `ThirdPersonCamera.js` | Over-the-shoulder camera (CameraRig controller) |
| `src/input/` | `TouchControls.js` | Floating joystick (left), swipe look + pinch zoom (right); WASD/mouse fallback for desktop tests |
| `src/graphics/` | `PerformanceGovernor.js` | Steps the preset down if the frame rate stays low at minimum resolution |

Changed existing files (small): `src/config.js` (initial scene, `player`, `cameraRig` settings, version), `src/scenes/index.js` (registration), `README.md`, `vendor/three/README.txt` (earlier). Unchanged: `ELVEN.html`, `launcher/`, `src/core`, `index.html`, Three.js.

## Tuning (all in `src/config.js`)
`cameraRig.distance / minDistance / maxDistance / pitch / shoulder / lookHeight / sensitivity / invertY / rotationSmoothing / followSmoothing`;
`player.walkSpeed / runSpeed / accel / decel`. Terrain density: `TERRAIN.segments` in `VillageTerrain.js` (lower = fewer triangles).

## Performance design
- Everything static is merged: houses = 2 meshes total, props = 2, bridge = 1; ~70 draw calls per frame (measured).
- Trees, rocks, grass, flowers, pebbles, reeds are InstancedMesh split into spatial cells -> culled by the camera AND the shadow frustum.
- Shadow frustum (34 m) follows the player and snaps to texels; map size and distance follow the preset (512/1024/2048).
- Quality presets scale tree/grass/flower counts, shadow size and pixel ratio; AdaptiveQuality lowers resolution under load; PerformanceGovernor lowers the preset if that is not enough.
- No external assets: nothing extra to download (the launcher manifest lists all 56 code files, 1.4 MB).
