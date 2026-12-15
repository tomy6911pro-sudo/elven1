/* ELVEN host-side launcher (CLASSIC script, not an ES module).
 *
 * Loaded by ELVEN.html from the host over HTTPS. A page opened from file:// has an opaque origin ("null"),
 * so it cannot rely on local relative files; everything below therefore uses ABSOLUTE URLs built from the one
 * host address that ELVEN.html passes in (the address lives in host.config.json -> ELVEN.html, nowhere else).
 *
 * Steps (see docs/): connect -> manifest + index.html shell -> <base> + import map + CSS -> download all files
 * with real progress -> mount the game's DOM shell -> import('src/main.js') -> hand over to the game.
 *
 * Needs on the host: CORS headers (.htaccess) because file:// pages are cross-origin to the host.
 * No CDN is used: Three.js comes from vendor/three/three.module.js on the host.
 */
(function () {
  'use strict';

  var VERSION = '1.0.0';
  var CFG = {
    manifestPath: 'launcher/manifest.json',
    shellPath: 'index.html',            // single source of truth for the game's DOM (menu + canvas + loading/error screens)
    mainModule: 'src/main.js',
    menuScript: 'src/ui/MainMenu.js',   // classic script: main menu + narrator page + the "start the game" signal
    shellIds: ['elven-main-menu', 'game-root', 'loading-screen', 'error-screen'],
    optionalShellIds: ['elven-main-menu'], // an older index.html without the menu must not block the game
    concurrency: 6,
    requestTimeoutMs: 20000,            // waiting for response headers
    stallTimeoutMs: 20000,              // no bytes received for this long => stalled
    retries: 2,                         // extra attempts per request
    pFrom: 6, pTo: 96                   // progress window (%) used by the file download phase
  };

  var state = { ui: null, base: '', manifest: null, shellDoc: null, envReady: false, importing: false, running: false };

  function LErr(code, detail, extra) {
    var e = new Error(code + (detail ? ': ' + detail : ''));
    e.elvenCode = code; e.detail = detail || ''; e.extra = extra || {};
    return e;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function mb(n) { return (n / 1048576).toFixed(1); }

  /* ---------- networking helpers ---------- */

  // fetch with a timeout for the response headers. Always CORS, never sends cookies (cross-origin from "null").
  function fetchT(url, opts, ms, ctrl) {
    ctrl = ctrl || new AbortController();
    var o = { mode: 'cors', credentials: 'omit', signal: ctrl.signal };
    for (var k in opts) o[k] = opts[k];
    var timer = setTimeout(function () { ctrl.timedOut = true; ctrl.abort(); }, ms || CFG.requestTimeoutMs);
    return fetch(url, o).then(function (res) { clearTimeout(timer); return res; },
      function (err) { clearTimeout(timer); err.timedOut = !!ctrl.timedOut; throw err; });
  }

  // Turn a low-level fetch failure into a specific, user-meaningful error by probing the host.
  function explainNetworkFailure(err, what) {
    if (err && err.timedOut) return Promise.resolve(LErr('TIMEOUT', what));
    return new Promise(function (resolve) {
      state.ui.diagnose(function (kind) {
        if (kind === 'offline') resolve(LErr('OFFLINE', what));
        else if (kind === 'unreachable') resolve(LErr('HOST_UNREACHABLE', what));
        else if (kind === 'cors') resolve(LErr('CORS_BLOCKED', what));
        else resolve(LErr('DOWNLOAD_FAILED', what + ' (' + kind + ')'));
      });
    });
  }

  function httpErr(res, url) {
    var path = url.replace(state.base, '');
    return LErr(res.status === 404 ? 'FILE_MISSING' : 'HTTP_ERROR', 'HTTP ' + res.status + ' ' + path, { status: res.status, path: path });
  }

  // GET text/json with retries on network failures (not on HTTP errors).
  async function getWithRetry(url, kind, cache) {
    var last;
    for (var i = 0; i <= CFG.retries; i++) {
      try {
        var res = await fetchT(url, { cache: cache || 'no-cache' });
        if (!res.ok) throw httpErr(res, url);
        return kind === 'json' ? await res.json() : await res.text();
      } catch (e) {
        if (e && e.elvenCode) throw e;
        last = e;
        if (i < CFG.retries) { state.ui.progress(null, 'اتصال ناپایدار است؛ تلاش دوباره…'); await sleep(700 * (i + 1)); }
      }
    }
    throw await explainNetworkFailure(last, url.replace(state.base, ''));
  }

  /* ---------- environment injection ---------- */

  // <base> makes every document-relative URL in the game (e.g. AssetManager's assets/ path) point at the host
  // instead of the local file. Import map gives bare 'three' an absolute, local-to-host target (no CDN).
  function injectEnvironment() {
    if (state.envReady) return Promise.resolve();
    var head = document.head;
    var base = document.createElement('base');
    base.href = state.base;
    head.insertBefore(base, head.firstChild);

    var map = document.createElement('script');
    map.type = 'importmap';
    map.textContent = JSON.stringify({ imports: {
      'three': state.base + 'vendor/three/three.module.js',
      'three/addons/': state.base + 'vendor/three/addons/'
    } });
    head.appendChild(map);
    state.envReady = true;

    return new Promise(function (resolve, reject) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = state.base + 'css/main.css';
      var t = setTimeout(function () { reject(LErr('TIMEOUT', 'css/main.css')); }, CFG.requestTimeoutMs);
      link.onload = function () { clearTimeout(t); resolve(); };
      link.onerror = function () { clearTimeout(t); reject(LErr('FILE_MISSING', 'css/main.css')); };
      head.appendChild(link);
    });
  }

  /* ---------- download with real progress ---------- */

  async function downloadAll(files, onProgress) {
    var total = 0, i;
    for (i = 0; i < files.length; i++) total += files[i].size || 0;
    var got = new Array(files.length).fill(0);
    var queue = files.map(function (f, idx) { return { f: f, idx: idx }; })
      .sort(function (a, b) { return (b.f.size || 0) - (a.f.size || 0); });
    var failure = null, controllers = [];

    function report() {
      var sum = 0; for (var k = 0; k < got.length; k++) sum += got[k];
      onProgress(sum, total);
    }
    function abortAll() { controllers.forEach(function (c) { c.abort(); }); }

    async function fetchOne(item) {
      var f = item.f, url = state.base + f.path, lastErr;
      for (var attempt = 0; attempt <= CFG.retries; attempt++) {
        if (failure) return;
        var ctrl = new AbortController(); controllers.push(ctrl);
        got[item.idx] = 0;
        var stallTimer = null;
        function arm() { clearTimeout(stallTimer); stallTimer = setTimeout(function () { ctrl.stalled = true; ctrl.abort(); }, CFG.stallTimeoutMs); }
        try {
          var res = await fetchT(url, { cache: 'default' }, CFG.requestTimeoutMs, ctrl);
          if (!res.ok) throw httpErr(res, url);
          arm();
          if (res.body && res.body.getReader) {
            var reader = res.body.getReader();
            for (;;) {
              var r = await reader.read();
              if (r.done) break;
              got[item.idx] += r.value.byteLength; arm(); report();
            }
          } else {
            got[item.idx] = (await res.arrayBuffer()).byteLength; report();
          }
          clearTimeout(stallTimer);
          return;
        } catch (e) {
          clearTimeout(stallTimer);
          if (e && e.elvenCode) {
            // Optional files (assets/*) may be missing if the manifest is stale: warn, do not block the game.
            if (!f.required && e.elvenCode === 'FILE_MISSING') { console.warn('[ELVEN launcher] optional file missing:', f.path); got[item.idx] = f.size || 0; report(); return; }
            throw e;
          }
          lastErr = ctrl.stalled ? Object.assign(e, { timedOut: true }) : e;
          if (failure) return;
          if (attempt < CFG.retries) { state.ui.progress(null, 'اتصال ناپایدار است؛ تلاش دوباره…'); await sleep(700 * (attempt + 1)); }
        }
      }
      throw await explainNetworkFailure(lastErr, f.path);
    }

    async function worker() {
      while (queue.length && !failure) {
        var item = queue.shift();
        try { await fetchOne(item); }
        catch (e) { if (!failure) { failure = e; abortAll(); } return; }
      }
    }
    var workers = [];
    for (i = 0; i < Math.min(CFG.concurrency, queue.length); i++) workers.push(worker());
    await Promise.all(workers);
    if (failure) throw failure;
  }

  /* ---------- game DOM shell ---------- */

  function mountShell(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var nodes = [];
    for (var i = 0; i < CFG.shellIds.length; i++) {
      var el = doc.getElementById(CFG.shellIds[i]);
      if (!el) {
        // The menu is optional: without it the game still runs (it just starts without the narrator page).
        if (CFG.optionalShellIds.indexOf(CFG.shellIds[i]) !== -1) continue;
        throw LErr('SHELL_FAILED', '#' + CFG.shellIds[i] + ' not found in ' + CFG.shellPath);
      }
      nodes.push(document.importNode(el, true));
    }
    nodes.forEach(function (n) { document.body.appendChild(n); });
  }

  // index.html loads the menu with <script defer src="...">, but only the markup is imported above, so the menu
  // controller has to be loaded here. Without it the narrator page never dispatches "elven:story-complete" and the
  // village would stay locked (no controls, no intro cinematic), so a failure is reported but not made fatal:
  // VillageScene starts itself when the menu is missing entirely.
  function loadMenu() {
    if (!document.getElementById('elven-main-menu')) return Promise.resolve();
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.type = 'module'; // the menu imports the shared music level and the quality key
      s.src = state.base + CFG.menuScript;
      s.onload = function () { resolve(); };
      s.onerror = function () {
        console.warn('[ELVEN launcher] menu script missing:', CFG.menuScript);
        var menu = document.getElementById('elven-main-menu');
        if (menu && menu.parentNode) menu.parentNode.removeChild(menu); // no menu => the scene starts by itself
        resolve();
      };
      document.head.appendChild(s);
    });
  }

  /* ---------- main flow ---------- */

  async function run() {
    if (state.running) return;
    state.running = true;
    var ui = state.ui;
    try {
      ui.setConnection('checking');
      ui.progress(CFG.pFrom - 4, 'در حال اتصال به سرور…');

      var results = await Promise.all([
        getWithRetry(state.base + CFG.manifestPath + '?_=' + Date.now(), 'json', 'no-store'),
        getWithRetry(state.base + CFG.shellPath, 'text', 'no-cache')
      ]);
      var manifest = results[0], shellHtml = results[1];
      if (!manifest || !Array.isArray(manifest.files)) throw LErr('MANIFEST_INVALID', 'launcher/manifest.json');
      state.manifest = manifest;
      ui.setConnection('ok');
      ui.setBuild(manifest.version);

      ui.progress(CFG.pFrom - 2, 'آماده‌سازی محیط اجرا…');
      await injectEnvironment();

      var files = manifest.files;
      ui.progress(CFG.pFrom, 'در حال دریافت منابع بازی…');
      await downloadAll(files, function (sum, total) {
        var frac = total > 0 ? Math.min(1, sum / total) : 1;
        ui.progress(CFG.pFrom + frac * (CFG.pTo - CFG.pFrom),
          'در حال دریافت منابع بازی… ' + mb(sum) + ' از ' + mb(total) + ' مگابایت');
      });

      ui.progress(97, 'در حال راه‌اندازی بازی…');
      mountShell(shellHtml);
      await loadMenu();

      state.importing = true; // a failed dynamic import can be cached by the browser -> retry then needs a reload
      await import(state.base + CFG.mainModule);

      ui.progress(100, 'آماده!');
      ui.done(); // the game's own loading screen (z-index below the launcher's) continues from here
    } catch (e) {
      state.running = false;
      var err = e;
      if (!(e && e.elvenCode)) {
        // import() failures and unexpected exceptions
        err = state.importing ? LErr('MODULE_FAILED', String(e && e.message || e)) : LErr('UNEXPECTED', String(e && e.message || e));
        if (state.importing && e instanceof TypeError) err = await explainNetworkFailure(e, CFG.mainModule).then(function (x) { return x.elvenCode === 'DOWNLOAD_FAILED' ? LErr('MODULE_FAILED', String(e.message)) : x; });
      }
      console.error('[ELVEN launcher]', e);
      ui.setConnection(err.elvenCode === 'OFFLINE' || err.elvenCode === 'HOST_UNREACHABLE' || err.elvenCode === 'CORS_BLOCKED' ? 'bad' : 'unknown');
      ui.fail(err.elvenCode, { detail: err.detail || err.message, extra: err.extra });
    }
  }

  window.ElvenLauncher = {
    version: VERSION,
    start: function (opts) {
      state.ui = opts.ui;
      state.base = opts.host.replace(/\/?$/, '/');
      state.running = false;
      return run();
    },
    retry: function () {
      if (state.importing) { location.reload(); return; }
      state.running = false;
      return run();
    }
  };
})();
