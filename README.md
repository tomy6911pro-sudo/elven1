# ELVEN (الون) — Phase 1: Foundation

Static, build-free 3D game foundation (Three.js + ES modules). Runs on plain cPanel hosting.

## 0. Three.js
`vendor/three/three.module.js` (Three.js r170, MIT) is bundled. No CDN is used anywhere.

## Phase 3 — Village of Elven (explorable, third-person)
See `docs/PHASE3-NOTES.md`. Left stick = move, swipe right half = camera, pinch = distance.

## Phase 2 — standalone `ELVEN.html` launcher
Students get ONE file, `ELVEN.html`; the game itself is downloaded from the host. See `docs/INSTALL-CPANEL.fa.md`,
`docs/HANDOUT-STUDENTS.fa.md`, `docs/TESTING-ANDROID-IOS.fa.md`. Host address: `host.config.json` → `python3 tools/build_launcher.py`.
The game itself (`src/`, `index.html`, `css/`) is unchanged and still runs directly from the host at `/`.

## Folder structure
```
elven/
├─ index.html            entry: import map, canvas, loading + error screens
├─ .htaccess             optional MIME/charset/gzip hints (all guarded)
├─ css/main.css          loading screen, error screen, debug panel, layout
├─ vendor/three/         YOU add three.module.js here (README.txt explains)
├─ assets/               models/ textures/ audio/ fonts/ images/  (empty on purpose, no fake files)
└─ src/
   ├─ main.js            preflight checks, then dynamic-imports the engine
   ├─ config.js          engine configuration
   ├─ core/              Engine (boot + loop), Renderer, GameLoop, SceneManager, AssetManager,
   │                     GameState, EventBus, System (base), Capabilities, Fullscreen, Errors, Async
   ├─ graphics/          GraphicsSettings (high/medium/low presets), AdaptiveQuality
   ├─ camera/            CameraRig (smoothing, controller hook, cinematic transitions)
   ├─ scenes/            BaseScene, TechTestScene, index.js (scene registry)
   ├─ world/             procedural content: sky/sun/fog, terrain, trees, rocks, shrine, buildings
   ├─ ui/                LoadingScreen, ErrorScreen, DebugPanel
   └─ systems/           future gameplay systems (README only)
```

## Upload to cPanel
1. (`vendor/three/three.module.js` is already included.)
2. cPanel → File Manager → open `public_html` → create folder `elven`.
3. Upload the ZIP into `public_html/elven/`, right-click → Extract, then make sure `index.html` sits directly in
   `public_html/elven/` (not in a nested `elven/elven/`). Delete the ZIP afterwards.
4. Visit `https://YOUR-DOMAIN/elven/`.  No Node, PHP, database or build step is involved.
Serve over HTTPS (or localhost): ES modules do not run from `file://`.

## Launch / test
- Locally: `python3 -m http.server 8000` in this folder → http://localhost:8000/
- Developer panel: add `?debug=1` (remembered; `?debug=0` clears it). Backquote (`) hides/shows it.
  It shows FPS, frame time, GPU, resolution/pixel ratio/scale, scene, loading status, draw calls, and has
  buttons to switch quality presets and fullscreen.
- Force a preset: `?quality=low|medium|high`.
- Expect: loading screen → a golden-hour valley with sky, clouds, fog, a forest, rocks, cottages, a tower,
  an archway and a glowing crystal shrine, viewed by a slowly orbiting camera. There are no controls by design.

## Architecture notes
- Boot flow: capabilities → renderer → assets → state → scene (+ shader precompile) → ready → loop.
- `main.js` does not import Three.js statically, so a missing vendor file yields a readable error screen.
- Static scenes render shadows once (`staticShadows`); dynamic scenes flip to per-frame shadows.
- AdaptiveQuality only lowers the render *scale* when frames are slow, then restores it. Presets are never locked low.
- To add a scene: subclass `BaseScene`, register it in `scenes/index.js`. To add gameplay: subclass `System`.
- Assets: `engine.assets.load([{key,type,url}])` with types texture|image|audio|font|json|model; progress + errors reported.
- Single-file packaging later: all paths are relative, there is no runtime fetching of code, and the import map
  makes bundling with esbuild/rollup a one-command step.

## Honest status and limitations
- Run in a real browser after the first upload; the lighting/colour values below were tuned from the first real run, but
  any new material or light still needs a look on a phone (WebGL is much slower there).
- NOT all of it is verified on a real device: the three GLB models, the narrator page timing on a low-end Android and
  the iPhone Safari behaviour described in `docs/TESTING-ANDROID-IOS.fa.md` are unverified.
- Persian font files are not bundled: the UI falls back to Vazirmatn/Tahoma/system fonts; drop a woff2 in
  `assets/fonts/` and load it via the AssetManager `font` type.
- Fullscreen API is unavailable on iPhone Safari. Anti-aliasing can only be chosen at startup.
- After a WebGL context loss the environment map is rebuilt; other edge cases of context restore are untested.
- Not implemented yet: save/load (so «ادامه بازی» is disabled), settings for sound, combat, inventory UI beyond the tray.
- Assets are heavy (~46 MB): the three characters are 34 MB of GLB. Draco/meshopt compression is the next step for
  slow connections.

## منوی اصلی و صفحهٔ روایت
صفحه منوی اصلی در `index.html` و `css/main.css` پیاده‌سازی شده است. کنترل‌گر مستقل آن `src/ui/MainMenu.js` است و
تصویر پس‌زمینه در `assets/images/elven-menu-bg.png` قرار دارد. «شروع بازی» صفحهٔ روایت را باز می‌کند و در پایان آن
رویداد `elven:story-complete` صادر می‌شود که `VillageScene` منتظر آن است؛ موزیک دهکده از همان صفحه شروع می‌شود و
سینماتیک آغازین آن را محو می‌کند، سپس صحنهٔ دهکده همان آهنگ را ادامه می‌دهد.

**صدای موزیک یک تنظیم دارد، نه چند تا — و از مسیر Web Audio پخش می‌شود.** Safari روی iPhone/iPad مقدار
`HTMLAudioElement.volume` را نادیده می‌گیرد و هر صوتی را با صدای کامل پخش می‌کند؛ به همین دلیل هر بار که موزیک
«کم» می‌شد روی گوشی هیچ تغییری شنیده نمی‌شد. حالا موزیک از `src/audio/MusicBus.js` (`MusicTrack` + `GainNode`)
پخش می‌شود که روی iOS هم واقعاً اثر دارد و اگر مرورگر Web Audio نداشت به `element.volume` برمی‌گردد.

عدد صدا در `src/audio/MusicLevel.js` نگه داشته می‌شود (`localStorage` → `elven.audio.musicLevel`، ۰ تا ۱۰۰) و
`CONFIG.audio.maxVolume` سقف ۱۰۰٪ است. سه جا آن را می‌خوانند و هر سه یک عدد را می‌شنوند: اسلایدر «صدای موزیک» در
تنظیمات منو (`#elven-music`)، دکمهٔ ♪ داخل بازی (`src/ui/AudioPanel.js`، گوشهٔ بالا-چپ)، و خود موزیک دهکده و
سینماتیک آغازین. تغییر صدا همان لحظه شنیده می‌شود (رویداد `elven:music-level`) و پس از reload هم می‌ماند.
هنگام صحبت آرِن، سامِن و مهتاب موزیک به ۱۵٪ همان سطح کم می‌شود و صدای گفتگوها همیشه روی حجم ۱ می‌ماند.

کیفیت گرافیک انتخاب‌شده هم در `localStorage` (`elven.graphics.quality`) ذخیره می‌شود و موتور در اجرای بعدی همان را
می‌خواند. گزینه ادامه بازی تا زمان اضافه شدن سیستم ذخیره/بارگذاری غیرفعال است.

معمای خانم مهتاب همیشه چپ‌به‌راست نوشته می‌شود (`.elven-math-question` با `direction:ltr`) و نوار ستاره در حالت افقی
به گوشهٔ بالا-چپ می‌رود، چون گوشهٔ بالا-راست جای پنل مأموریت است.

If the game is opened through `ELVEN.html`, the launcher imports the menu markup from `index.html` and loads
`src/ui/MainMenu.js` itself (`CFG.menuScript`); if that file is missing the launcher removes the menu and the village
starts on its own, so the player is never left without controls.
