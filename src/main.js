// Entry module. Deliberately imports nothing that depends on Three.js, so a missing
// vendor file produces a readable error screen instead of a blank page.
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
    await import('three');
  } catch (cause) {
    throw new EngineError('THREE_MISSING', 'Could not load vendor/three/three.module.js', { cause });
  }
  const { Engine } = await import('./core/Engine.js');
  const engine = new Engine({ loading, errors });
  await engine.boot();
  if (engine.debugEnabled) window.__elven = engine; // console access for developers only
}

start().catch((err) => {
  console.error('[ELVEN] Startup failed:', err);
  errors.show(toUserError(err));
});
