import * as THREE from 'three';
import { P } from './Palette.js';

// Shared PBR materials (MeshStandardMaterial everywhere => consistent response to the sun and environment).
export function createMaterials() {
  const std = (color, roughness = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
  const vc = (roughness, extra = {}) => std(0xffffff, roughness, { vertexColors: true, ...extra });
  return {
    terrain: vc(1),
    grass: vc(1, { side: THREE.DoubleSide }),
    foliage: vc(0.85, { flatShading: true }),
    bark: vc(0.95, { flatShading: true }),
    rock: vc(0.92, { flatShading: true }),
    stone: std(P.stone, 0.94, { flatShading: true }),
    stoneDark: std(P.stoneDark, 0.95, { flatShading: true }),
    plaster: std(P.plaster, 0.97),
    wood: std(P.wood, 0.85),
    woodDark: std(P.woodDark, 0.85),
    roofTerracotta: std(P.roofTerracotta, 0.8, { flatShading: true }),
    roofSlate: std(P.roofSlate, 0.7, { flatShading: true }),
    flag: std(P.flag, 0.8, { side: THREE.DoubleSide }),
    glow: std(0x2a1a0a, 0.6, { emissive: P.glow, emissiveIntensity: 2.0 }),
    crystal: std(P.crystal, 0.15, { emissive: 0x2aa8ff, emissiveIntensity: 1.5, metalness: 0.1, flatShading: true }),
  };
}
