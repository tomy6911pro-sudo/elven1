import * as THREE from 'three';
import { EngineError } from './Errors.js';

export class AssetLoadError extends EngineError {
  constructor(failures) {
    super('ASSET_LOAD_FAILED', `${failures.length} required asset(s) failed to load: ${failures.map((f) => `${f.key} (${f.url})`).join(', ')}`);
    this.failures = failures;
  }
}

// Manifest entry: { key, type, url, required = true, options = {} }
// Types: texture | image | audio | font | json | model (glTF/GLB, includes animation clips).
// URLs are relative to `basePath` (default "assets/"), so the game works from any sub-folder.
export class AssetManager {
  constructor({ events, basePath = 'assets/', concurrency = 6, maxAnisotropy = 1 }) {
    this.events = events; this.basePath = basePath; this.concurrency = concurrency; this.maxAnisotropy = maxAnisotropy;
    this.cache = new Map();
    this._loaders = new Map();
    this._registerDefaults();
  }

  registerLoader(type, loader) { this._loaders.set(type, loader); }
  resolve(url) { return new URL(url, new URL(this.basePath, document.baseURI)).href; }
  has(key) { return this.cache.has(key); }
  get(key) {
    const entry = this.cache.get(key);
    if (!entry) throw new Error(`Asset "${key}" is not loaded`);
    return entry.value;
  }

  async load(manifest, { onProgress } = {}) {
    const total = manifest.length;
    const pending = manifest.filter((item) => !this.cache.has(item.key));
    let done = total - pending.length;
    const failures = [];
    const report = (key) => {
      const info = { loaded: done, total, ratio: total ? done / total : 1, key };
      this.events.emit('asset:progress', info);
      onProgress?.(info);
    };
    if (done) report(null);

    let next = 0;
    const worker = async () => {
      while (next < pending.length) {
        const item = pending[next++];
        try {
          const value = await this._loadOne(item);
          this.cache.set(item.key, { type: item.type, value });
        } catch (cause) {
          const failure = { key: item.key, type: item.type, url: item.url, required: item.required !== false, cause };
          failures.push(failure);
          console.error(`[AssetManager] failed to load "${item.key}" (${item.url})`, cause);
          this.events.emit('asset:error', failure);
        }
        done++;
        report(item.key);
      }
    };
    await Promise.all(Array.from({ length: Math.min(this.concurrency, pending.length) }, worker));

    const fatal = failures.filter((f) => f.required);
    if (fatal.length) throw new AssetLoadError(fatal);
    return { loaded: total - failures.length, failures };
  }

  release(key) {
    const entry = this.cache.get(key);
    if (!entry) return;
    this._disposeValue(entry.value);
    this.cache.delete(key);
  }

  dispose() {
    for (const { value } of this.cache.values()) this._disposeValue(value);
    this.cache.clear();
  }

  _disposeValue(value) {
    if (value?.isTexture) value.dispose();
    else if (value?.scene?.traverse) {
      value.scene.traverse((o) => {
        o.geometry?.dispose?.();
        for (const m of [].concat(o.material ?? [])) {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
          m.dispose?.();
        }
      });
    }
  }

  _loadOne(item) {
    const loader = this._loaders.get(item.type);
    if (!loader) return Promise.reject(new Error(`No loader registered for asset type "${item.type}"`));
    return loader(this.resolve(item.url), item.options ?? {}, this);
  }

  _registerDefaults() {
    const fetchOk = async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
      return res;
    };
    this.registerLoader('texture', async (url, o, m) => {
      const tex = await new THREE.TextureLoader().loadAsync(url);
      tex.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(o.anisotropy ?? m.maxAnisotropy, m.maxAnisotropy);
      if (o.repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      return tex;
    });
    this.registerLoader('image', (url) => new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Image failed to load: ${url}`));
      img.src = url;
    }));
    this.registerLoader('audio', async (url) => (await fetchOk(url)).arrayBuffer()); // decoded later by the audio system
    this.registerLoader('json', async (url) => (await fetchOk(url)).json());
    this.registerLoader('font', async (url, o) => {
      if (!o.family) throw new Error('Font assets need options.family');
      const face = new FontFace(o.family, `url(${url})`, o.descriptors);
      await face.load();
      document.fonts.add(face);
      return face;
    });
    this.registerLoader('model', async (url) => {
      // GLTFLoader is a Three.js "addon": only needed (and only fetched) when a model is requested.
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      return new GLTFLoader().loadAsync(url);
    });
  }
}
