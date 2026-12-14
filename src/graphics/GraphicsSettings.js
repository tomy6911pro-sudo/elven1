// Quality presets. No settings menu yet; the architecture lets one drive setPreset()/override() later.
export const QUALITY_PRESETS = Object.freeze({
  high:   { label: 'High',   pixelRatioCap: 2,   antialias: true,  shadows: { enabled: true, mapSize: 2048, type: 'soft' }, density: 1,    grass: 1,   adaptive: { enabled: true, minScale: 0.7 } },
  medium: { label: 'Medium', pixelRatioCap: 1.5, antialias: true,  shadows: { enabled: true, mapSize: 1024, type: 'pcf'  }, density: 0.75, grass: 0.6, adaptive: { enabled: true, minScale: 0.6 } },
  low:    { label: 'Low',    pixelRatioCap: 1,   antialias: false, shadows: { enabled: true, mapSize: 512,  type: 'pcf'  }, density: 0.5,  grass: 0.3, adaptive: { enabled: true, minScale: 0.5 } },
});

/** Also written by the main menu (src/ui/MainMenu.js): the choice there must survive into the next run. */
export const QUALITY_STORAGE_KEY = 'elven.graphics.quality';

export class GraphicsSettings {
  constructor(events, presetName) {
    this.events = events;
    this.presetName = '';
    this.values = null;
    this.setPreset(presetName, { silent: true });
  }

  static storedPreset() {
    try {
      const saved = localStorage.getItem(QUALITY_STORAGE_KEY);
      return saved && QUALITY_PRESETS[saved] ? saved : null;
    } catch (err) {
      return null; // private mode / storage disabled
    }
  }

  static pickDefault(capabilities, config) {
    const q = new URLSearchParams(location.search).get(config.graphics.queryParam);
    if (q && QUALITY_PRESETS[q]) return q;
    const saved = GraphicsSettings.storedPreset();
    if (saved) return saved;
    const d = config.graphics.defaultPreset;
    if (capabilities.softwareRenderer) return d.software;
    return capabilities.isMobile ? d.mobile : d.desktop;
  }

  setPreset(name, { silent = false } = {}) {
    const preset = QUALITY_PRESETS[name];
    if (!preset) throw new Error(`Unknown graphics preset "${name}"`);
    this.presetName = name;
    this.values = structuredClone(preset);
    if (!silent) this.events.emit('graphics:changed', this);
  }

  /** Shallow-merge custom values (e.g. a future "shadow quality" slider). */
  override(patch) {
    this.values = { ...this.values, ...patch };
    this.presetName = 'custom';
    this.events.emit('graphics:changed', this);
  }
}
