// Cross-browser fullscreen helper. iPhone Safari has no element fullscreen; isSupported() reports that honestly.
const el = () => document.documentElement;
export const Fullscreen = {
  isSupported() { return !!(el().requestFullscreen || el().webkitRequestFullscreen); },
  isActive() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  async toggle() {
    if (!this.isSupported()) return false;
    if (this.isActive()) await (document.exitFullscreen?.() ?? document.webkitExitFullscreen());
    else await (el().requestFullscreen?.() ?? el().webkitRequestFullscreen());
    return this.isActive();
  },
};
