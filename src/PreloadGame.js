const root = new URL('../', import.meta.url);
const paths = [
  'vendor/three/three.module.js', 'vendor/three/addons/loaders/GLTFLoader.js',
  'vendor/three/addons/utils/BufferGeometryUtils.js',
  'assets/models/characters/Aren_Final.glb', 'assets/models/npc/samen.glb', 'assets/models/npc/mahtab.glb',
  ...['aren-intro', 'aren-night-return', 'aren-observatory', 'aren_accepts_delivery', 'aren_meets_samen', 'intro-music', 'mahtab_challenge_intro', 'mahtab_correct_answer', 'mahtab_greeting', 'mahtab_question_intro', 'narration', 'observatory-ambient', 'samen_food_request', 'victory', 'village-music', 'village-night'].map(name => `assets/audio/${name}.mp3`),
  ...['elder.png', 'elven-menu-bg.png', 'narrator-scroll.png', 'parchment.png', 'village-intro.png', 'village.jpg'].map(name => `assets/images/${name}`),
  'assets/quiz/observatory-pattern.webp', 'assets/quiz/observatory-subtraction.webp',
  'assets/video/ending-village.webp', 'assets/video/part-one-ending.mp4',
];

async function openCache() {
  if (!navigator.serviceWorker || !globalThis.caches) return null;
  let timeout;
  try {
    const controller = (async () => {
      await navigator.serviceWorker.register(new URL('preload-sw.js', root), { scope: root.href });
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
      }
      return caches.open(`elven:${root.pathname}:preload-1`);
    })();
    return await Promise.race([controller, new Promise(resolve => { timeout = setTimeout(() => resolve(null), 8000); })]);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function preloadGame(report) {
  const number = new Intl.NumberFormat('fa-IR');
  const progress = done => report(done / paths.length, `دانلود فایل‌های بازی: ${number.format(done)} از ${number.format(paths.length)}`);
  progress(0);
  const cache = await openCache();
  let next = 0, done = 0;
  const cancellation = new AbortController();
  async function worker() {
    while (next < paths.length && !cancellation.signal.aborted) {
      const path = paths[next++];
      const url = new URL(path, root).href;
      if (!cache || !await cache.match(url)) {
        for (let attempt = 0; ; attempt++) {
          const timeout = setTimeout(() => download.abort(), 120000);
          const download = new AbortController();
          const cancel = () => download.abort();
          cancellation.signal.addEventListener('abort', cancel, { once: true });
          try {
            const response = await fetch(url, { cache: cache ? 'reload' : 'force-cache', signal: download.signal });
            if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
            if (cache) await cache.put(url, response);
            else await response.arrayBuffer();
            break;
          } catch (error) {
            if (attempt >= 1 || cancellation.signal.aborted) throw new Error(`${path}: ${error.message}`, { cause: error });
          } finally {
            clearTimeout(timeout);
            cancellation.signal.removeEventListener('abort', cancel);
          }
        }
      }
      progress(++done);
    }
  }
  try { await Promise.all(Array.from({ length: 4 }, worker)); }
  finally { cancellation.abort(); }
}
