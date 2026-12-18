// Entry module. Deliberately imports nothing that depends on Three.js, so a missing
// vendor file produces a readable error screen instead of a blank page.
import { preloadGame } from './PreloadGame.js?v=1';
import { CONFIG } from './config.js';
import { LoadingScreen } from './ui/LoadingScreen.js';
import { ErrorScreen } from './ui/ErrorScreen.js';
import { EngineError, toUserError } from './core/Errors.js';

const loading = new LoadingScreen();
const errors = new ErrorScreen();
loading.setVersion(`${CONFIG.name} ${CONFIG.version}`);

async function start() {
  if (typeof HTMLScriptElement.supports === 'function' && !HTMLScriptElement.supports('importmap')) {
    throw new EngineError('IMPORTMAP_UNSUPPORTED', 'This browser does not support import maps.');
  }
  try {
    await preloadGame((ratio, label) => loading.set(ratio * 0.8, label));
  } catch (cause) {
    errors.show({ titleFa: 'دانلود فایل‌های بازی کامل نشد', titleEn: 'Game download incomplete', messageFa: 'صفحه را دوباره بارگذاری کن؛ فایل‌هایی که ذخیره شده‌اند دوباره دانلود نمی‌شوند.', messageEn: 'Reload to retry the download.', detail: cause.message, code: 'ASSET_PRELOAD_FAILED' });
    return;
  }
  try {
    await import('three');
  } catch (cause) {
    throw new EngineError('THREE_MISSING', 'Could not load vendor/three/three.module.js', { cause });
  }
  const { Engine } = await import('./core/Engine.js');
  const engine = new Engine({ loading: {
    set: (ratio, label) => loading.set(0.8 + ratio * 0.2, label),
    hide: () => loading.hide(),
  }, errors });
  await engine.boot();
  if (engine.debugEnabled) window.__elven = engine; // console access for developers only
}

start().catch((err) => {
  console.error('[ELVEN] Startup failed:', err);
  errors.show(toUserError(err));
});
