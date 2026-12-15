// Frees GPU memory held by an object tree (geometries, materials and their textures).
export function disposeObject3D(root) {
  root.traverse((o) => {
    o.geometry?.dispose?.();
    for (const m of [].concat(o.material ?? [])) {
      for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
      m.dispose?.();
    }
    if (o.isInstancedMesh) o.dispose();
  });
}
