// Detects WebGL support and device traits. Uses a throw-away canvas and releases its context immediately.
export function detectCapabilities() {
  const canvas = document.createElement('canvas');
  const attrs = { powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false };
  let gl = null;
  let webgl = 0;
  try {
    gl = canvas.getContext('webgl2', attrs);
    if (gl) webgl = 2;
    else {
      gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
      if (gl) webgl = 1;
    }
  } catch (err) {
    console.warn('[Capabilities] WebGL probe threw', err);
  }

  const ua = navigator.userAgent || '';
  const coarse = matchMedia('(pointer: coarse)').matches;
  const caps = {
    webgl, gpu: 'unknown', vendor: 'unknown', softwareRenderer: false,
    maxTextureSize: 0, maxAnisotropy: 1,
    isTouch: navigator.maxTouchPoints > 0 || coarse,
    isMobile: /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && coarse),
    devicePixelRatio: window.devicePixelRatio || 1,
  };

  if (gl) {
    caps.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      caps.gpu = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || caps.gpu;
      caps.vendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || caps.vendor;
    }
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) caps.maxAnisotropy = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    caps.softwareRenderer = /swiftshader|llvmpipe|software|basic render/i.test(String(caps.gpu));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return caps;
}
