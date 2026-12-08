import * as THREE from 'three';
import { fbm, smoothstep } from './Noise.js';
import { P } from './Palette.js';

export const TERRAIN = { size: 440, segments: 176 };

/** Ground height at world (x, z): flat-ish central clearing, rolling hills and a raised rim framing the valley. */
export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const open = smoothstep(34, 80, d);
  const hills = (fbm(x * 0.011 + 12.3, z * 0.011 - 7.1, 4, 1) - 0.5) * 34;
  const rim = smoothstep(95, 215, d) * 16;
  const fine = (fbm(x * 0.07, z * 0.07, 3, 2) - 0.5) * 1.4;
  return (hills + rim) * open + fine * (0.2 + 0.8 * open);
}

export const pathCenterZ = (x) => 6 + Math.sin(x * 0.05) * 7 + Math.sin(x * 0.013 + 1) * 14;
/** 1 on the dirt road, 0 away from it. */
export function pathMask(x, z) {
  const d = Math.abs(z - pathCenterZ(x)) + (fbm(x * 0.2, z * 0.2, 2, 5) - 0.5) * 1.4;
  return 1 - smoothstep(1.5, 3.2, d);
}

export function createTerrain(material) {
  const geo = new THREE.PlaneGeometry(TERRAIN.size, TERRAIN.size, TERRAIN.segments, TERRAIN.segments);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  const nrm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color(), lush = new THREE.Color(P.grassLush), deep = new THREE.Color(P.grassDeep);
  const dry = new THREE.Color(P.grassDry), dirt = new THREE.Color(P.dirt), rock = new THREE.Color(P.rockSlope);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const slope = 1 - nrm.getY(i);
    c.copy(deep).lerp(lush, smoothstep(0.25, 0.75, fbm(x * 0.05, z * 0.05, 3, 9)));
    c.lerp(dry, smoothstep(0.55, 0.85, fbm(x * 0.02 + 50, z * 0.02 + 50, 3, 4)) * 0.6);
    c.lerp(dirt, pathMask(x, z));
    c.lerp(rock, smoothstep(0.1, 0.28, slope));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'Terrain';
  mesh.receiveShadow = true;
  return mesh;
}
