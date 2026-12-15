import * as THREE from 'three';

/** Shared materials. Wind uniform drives the grass sway (one shared time value, no per-frame allocation). */
export function createVillageMaterials() {
  const wind = { value: 0 };
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...o });
  const grass = std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  grass.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = wind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
        float k = position.y * position.y;
        transformed.x += sin(uWind * 1.7 + ph) * 0.11 * k;
        transformed.z += cos(uWind * 1.3 + ph * 1.3) * 0.08 * k;
      #endif`);
  };
  return {
    wind,
    terrain: std({ vertexColors: true, roughness: 1 }),
    solid: std({ vertexColors: true, roughness: 0.85, flatShading: true }),
    foliage: std({ vertexColors: true, roughness: 0.78, flatShading: true }),
    rock: std({ vertexColors: true, roughness: 0.92, flatShading: true }),
    grass,
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    flower: std({ roughness: 0.7, flatShading: true }),
    pad: std({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }),
  };
}
