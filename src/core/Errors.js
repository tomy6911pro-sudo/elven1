// Typed engine errors plus the user-facing (Persian + English) messages shown on the error screen.
export class EngineError extends Error {
  constructor(code, message, { cause, hint } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'EngineError';
    this.code = code;
    this.hint = hint;
  }
}

const MESSAGES = {
  THREE_MISSING: {
    titleFa: 'کتابخانه گرافیکی پیدا نشد', titleEn: 'Three.js library not found',
    messageFa: 'فایل Three.js در پوشه vendor/three قرار داده نشده است.',
    messageEn: 'vendor/three/three.module.js could not be loaded. Follow vendor/three/README.txt, then reload.',
    hint: 'Also check the file name/case and that the server returns it with a JavaScript MIME type.',
  },
  IMPORTMAP_UNSUPPORTED: {
    titleFa: 'مرورگر پشتیبانی نمی‌شود', titleEn: 'Browser too old',
    messageFa: 'لطفاً مرورگر خود را به‌روزرسانی کنید (Chrome 89+، Safari 16.4+، Firefox 108+).',
    messageEn: 'This browser lacks import-map support. Update it (Chrome 89+, Safari 16.4+, Firefox 108+).',
  },
  WEBGL_UNAVAILABLE: {
    titleFa: 'WebGL در دسترس نیست', titleEn: 'WebGL is unavailable',
    messageFa: 'مرورگر یا دستگاه شما WebGL را پشتیبانی نمی‌کند یا شتاب سخت‌افزاری غیرفعال است.',
    messageEn: 'Enable hardware acceleration in the browser settings, update your graphics drivers, or try another browser/device.',
  },
  WEBGL2_REQUIRED: {
    titleFa: 'WebGL 2 لازم است', titleEn: 'WebGL 2 is required',
    messageFa: 'این بازی به WebGL 2 نیاز دارد. مرورگر خود را به‌روزرسانی کنید.',
    messageEn: 'Only WebGL 1 was found, but this version of Three.js needs WebGL 2. Update the browser or device.',
  },
  RENDERER_INIT_FAILED: {
    titleFa: 'راه‌اندازی گرافیک ناموفق بود', titleEn: 'Renderer failed to start',
    messageFa: 'ساخت زمینه گرافیکی ممکن نشد. صفحه را دوباره بارگذاری کنید یا برنامه‌های سنگین را ببندید.',
    messageEn: 'The WebGL context could not be created. Reload the page or close other GPU-heavy tabs/apps.',
  },
  ASSET_LOAD_FAILED: {
    titleFa: 'بارگذاری منابع ناموفق بود', titleEn: 'Asset loading failed',
    messageFa: 'برخی از فایل‌های لازم بازی بارگذاری نشدند.',
    messageEn: 'One or more required asset files could not be loaded. See details below.',
  },
  SCENE_LOAD_FAILED: {
    titleFa: 'ساخت صحنه ناموفق بود', titleEn: 'Scene failed to load',
    messageFa: 'هنگام ساخت صحنه خطایی رخ داد.', messageEn: 'An error occurred while building the scene. See details below.',
  },
  RUNTIME_ERROR: {
    titleFa: 'خطای اجرایی', titleEn: 'Runtime error',
    messageFa: 'بازی به دلیل یک خطای مکرر متوقف شد.', messageEn: 'The game stopped after repeated errors in the frame loop.',
  },
  UNKNOWN: {
    titleFa: 'خطای ناشناخته', titleEn: 'Unexpected error',
    messageFa: 'مشکلی پیش آمد. صفحه را دوباره بارگذاری کنید.', messageEn: 'Something went wrong. Reload the page; details are below.',
  },
};

function describe(err) {
  if (!err) return '';
  const lines = [`${err.name ?? 'Error'}: ${err.message ?? String(err)}`];
  if (err.failures) for (const f of err.failures) lines.push(`  - ${f.key} (${f.type}) ${f.url}: ${f.cause?.message ?? f.cause}`);
  if (err.cause) lines.push(`Caused by: ${err.cause.name ?? ''} ${err.cause.message ?? err.cause}`);
  if (err.stack) lines.push(...String(err.stack).split('\n').slice(0, 6));
  return lines.join('\n');
}

export function toUserError(err) {
  const code = err instanceof EngineError && MESSAGES[err.code] ? err.code : 'UNKNOWN';
  return { code, ...MESSAGES[code], hint: err?.hint ?? MESSAGES[code].hint, detail: describe(err) };
}
