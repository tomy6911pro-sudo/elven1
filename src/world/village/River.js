import * as THREE from 'three';
import { riverX, riverHalf, waterLevel, terrainHeight, RIVER } from './VillageMap.js';

const VERT = /* glsl */`
#include <fog_pars_vertex>
attribute float aDepth; attribute float aSlope; attribute float aFoam;
varying vec2 vUv; varying float vDepth; varying float vSlope; varying float vFoam; varying vec3 vW;
void main() {
  vUv = uv; vDepth = aDepth; vSlope = aSlope; vFoam = aFoam;
  vW = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
uniform float uTime; uniform vec3 uDeep, uShallow, uLight, uFoam;
varying vec2 vUv; varying float vDepth; varying float vSlope; varying float vFoam; varying vec3 vW;
#include <fog_pars_fragment>
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float fall = smoothstep(0.18, 0.5, vSlope);
  // vUv.x = metres across the river, vUv.y = metres along the flow: stylised cells that drift downstream
  vec2 q = vec2(vUv.x * 0.42, vUv.y * 0.30 - uTime * 0.55);
  float n1 = noise(q * 1.6), n2 = noise(q * 3.1 + 7.0), n3 = noise(q * 0.8 - 3.0);
  vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 1.3, vDepth));
  col = mix(col, uDeep * 0.82, smoothstep(0.45, 0.2, n3) * 0.5);
  col = mix(col, uLight, smoothstep(0.60, 0.66, n1) * 0.62 + smoothstep(0.70, 0.74, n2) * 0.35);
  float shore = smoothstep(0.42, 0.0, vDepth + (noise(q * 3.4 + uTime * 0.25) - 0.5) * 0.45);
  col = mix(col, uFoam, shore * 0.92);
  float streak = noise(vec2(vUv.x * 1.9, vUv.y * 0.22 + uTime * 2.4));
  vec3 fallCol = mix(uLight, uFoam, smoothstep(0.32, 0.72, streak));
  col = mix(col, fallCol, fall);
  float churn = vFoam * smoothstep(0.30, 0.62, noise(vW.xz * 1.4 + vec2(0.0, uTime * 0.7)));
  col = mix(col, uFoam, clamp(churn, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** River ribbon (also the waterfall: the bed climbs the cliff, so the same strip turns into a falling sheet). */
export function createRiver() {
  const zs = [];
  for (let z = -100; z < -58; z += 1) zs.push(z);
  for (let z = -58; z <= RIVER.z1; z += 2.5) zs.push(z);
  const N = 15, pos = [], uv = [], depth = [], slope = [], foam = [], idx = [];
  let along = 0, prev = null;
  zs.forEach((z, r) => {
    const cx = riverX(z), w = riverHalf(z) + 0.5, wl = waterLevel(z);
    const sl = Math.min(1, Math.abs(waterLevel(z + 0.5) - waterLevel(z - 0.5)) / 1.1);
    const pool = Math.exp(-Math.pow((z + 69) / 3.2, 2)), pool2 = Math.exp(-Math.pow((z + 82) / 2.5, 2)) * 0.4;
    if (prev) along += Math.hypot(cx - prev[0], z - prev[1]) + Math.abs(wl - prev[2]);
    prev = [cx, z, wl];
    for (let i = 0; i < N; i++) {
      const rd = (i / (N - 1) * 2 - 1) * w, x = cx + rd;
      pos.push(x, wl + 0.07 + 0.3 * sl, z);
      uv.push(rd, -along);
      depth.push(wl - terrainHeight(x, z));
      slope.push(sl);
      foam.push(Math.max(pool, pool2) * (1 - Math.abs(rd) / w * 0.5));
    }
    if (r > 0) for (let i = 0; i < N - 1; i++) {
      const a = (r - 1) * N + i, b = a + 1, c = r * N + i, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
  geo.setAttribute('aSlope', new THREE.Float32BufferAttribute(slope, 1));
  geo.setAttribute('aFoam', new THREE.Float32BufferAttribute(foam, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();

  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uDeep: { value: new THREE.Color(0x1f78b8) }, uShallow: { value: new THREE.Color(0x58c2e6) },
    uLight: { value: new THREE.Color(0x9fe0f6) }, uFoam: { value: new THREE.Color(0xf4fbff) },
  }]);
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, fog: true });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'River'; mesh.frustumCulled = false;
  return { mesh, update: (t) => { uniforms.uTime.value = t; } };
}
