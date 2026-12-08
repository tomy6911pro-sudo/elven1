import * as THREE from 'three';
import { P } from './Palette.js';

const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */`
uniform vec3 uZenith, uMid, uHorizon, uSunDir, uSunColor;
uniform float uTime;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.3, pow(h, 0.55)));
  col = mix(col, uZenith, smoothstep(0.25, 0.95, h));
  if (d.y < 0.0) col = uHorizon;                       // matches the fog colour, so the world fades seamlessly
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(sd, 6.0) * 0.28 + pow(sd, 90.0) * 0.55);
  col += uSunColor * smoothstep(0.9993, 0.9998, sd) * 3.0; // sun disc
  if (d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.18) * 0.55 + vec2(uTime * 0.006, 0.0);
    float c = smoothstep(0.50, 0.82, fbm(uv * 1.4));
    float fade = smoothstep(0.02, 0.28, d.y);
    vec3 lit = mix(vec3(0.74, 0.77, 0.84), vec3(1.0, 0.90, 0.76), pow(sd, 1.5));
    col = mix(col, lit, c * fade * 0.82);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Sky dome + fog + sun (with shadows) + hemisphere fill + image-based lighting generated from the sky itself.
export class Atmosphere {
  constructor(renderer, scene, { sunElevation = 26, sunAzimuth = 215, fogDensity = 0.0068 } = {}) {
    this.renderer = renderer; this.scene = scene;
    this.sunDir = new THREE.Vector3();
    const el = THREE.MathUtils.degToRad(sunElevation), az = THREE.MathUtils.degToRad(sunAzimuth);
    this.sunDir.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    this.fogDensity = fogDensity;
    this._envRT = null; this._shadowSize = 0;
  }

  build() {
    const u = {
      uZenith: { value: new THREE.Color(P.skyZenith) }, uMid: { value: new THREE.Color(P.skyMid) },
      uHorizon: { value: new THREE.Color(P.skyHorizon) }, uSunDir: { value: this.sunDir.clone() },
      uSunColor: { value: new THREE.Color(P.sunLight) }, uTime: { value: 0 },
    };
    this.uniforms = u;
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(900, 40, 24),
      new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: false }),
    );
    this.sky.name = 'SkyDome'; this.sky.renderOrder = -1000; this.sky.frustumCulled = false;

    this.scene.fog = new THREE.FogExp2(P.skyHorizon, this.fogDensity);
    this.rebuildEnvironment();
    this.scene.add(this.sky);

    this.hemi = new THREE.HemisphereLight(P.hemiSky, P.hemiGround, 0.55);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(P.sunLight, 3.0);
    this.sun.position.copy(this.sunDir).multiplyScalar(140);
    this.sun.target.position.set(0, 0, 0);
    const sh = this.sun.shadow;
    sh.camera.left = -62; sh.camera.right = 62; sh.camera.top = 62; sh.camera.bottom = -62; sh.camera.near = 1; sh.camera.far = 320;
    sh.bias = -0.0004; sh.normalBias = 0.05;
    this.scene.add(this.sun, this.sun.target);
  }

  /** Bakes the sky into a PMREM environment map (soft, correctly coloured ambient + reflections). Also used after context restore. */
  rebuildEnvironment() {
    this._envRT?.dispose();
    const tmp = new THREE.Scene();
    tmp.add(this.sky);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this._envRT = pmrem.fromScene(tmp, 0, 1, 2000);
    pmrem.dispose();
    tmp.remove(this.sky);
    this.scene.add(this.sky);
    this.scene.environment = this._envRT.texture;
    this.scene.environmentIntensity = 0.7;
  }

  update(dt, time, camera) {
    this.sky.position.copy(camera.position);
    this.uniforms.uTime.value = time;
  }

  applyQuality(values) {
    const sh = values.shadows;
    this.sun.castShadow = sh.enabled;
    if (sh.mapSize !== this._shadowSize) {
      this._shadowSize = sh.mapSize;
      this.sun.shadow.mapSize.set(sh.mapSize, sh.mapSize);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } // re-allocated at new size
    }
  }

  dispose() {
    this._envRT?.dispose(); this._envRT = null;
    this.sun?.shadow.map?.dispose();
  }
}
