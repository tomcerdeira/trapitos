import * as THREE from 'three'

/** Phones, tablets and low-memory machines: half-size textures and fewer samples per pixel from startup. */
export const SMALL = matchMedia('(pointer: coarse)').matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4

/** Releases the CPU copy once the GPU has the data. Only for meshes nobody reads again. */
export function release(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.boundingSphere) g.computeBoundingSphere()
  for (const a of [...Object.values(g.attributes), g.index]) if (a instanceof THREE.BufferAttribute) a.onUpload(function (this: THREE.BufferAttribute) { this.array = this.array.slice(0, 0) })
  return g
}
