import * as THREE from 'three'

/** Teléfonos, tabletas y equipos con poca memoria: texturas a la mitad y menos muestras por píxel desde el arranque. */
export const SMALL = matchMedia('(pointer: coarse)').matches || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4

/** Achica a la mitad la imagen de una textura opaca. */
export function halve(t: THREE.Texture): void {
  const im = t.image as HTMLImageElement
  const c = document.createElement('canvas')
  c.width = im.width >> 1
  c.height = im.height >> 1
  c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height)
  t.image = c
}
/** Lo mismo para las imágenes de un glb, que llevan recorte en el alfa y no pueden pasar por un lienzo. */
export async function halveMaps(root: THREE.Object3D): Promise<void> {
  const all = new Set<THREE.Texture>()
  root.traverse((o) => { if (o instanceof THREE.Mesh) for (const v of Object.values(o.material as object)) if (v instanceof THREE.Texture) all.add(v) })
  await Promise.all([...all].map(async (t) => {
    const im = t.image as ImageBitmap
    t.image = await createImageBitmap(im, { resizeWidth: im.width >> 1, resizeHeight: im.height >> 1, premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  }))
}
/** Suelta la copia de la CPU cuando la placa ya tiene los datos. Solo para mallas que nadie vuelve a leer. */
export function release(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!g.boundingSphere) g.computeBoundingSphere()
  for (const a of [...Object.values(g.attributes), g.index]) if (a instanceof THREE.BufferAttribute) a.onUpload(function (this: THREE.BufferAttribute) { this.array = this.array.slice(0, 0) })
  return g
}
