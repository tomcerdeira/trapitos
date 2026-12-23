import * as THREE from 'three'
import { texture } from '../../assets'
import { artSheets } from './murals'
import { ART_LAYERS, LAYERS } from './styles'

const DEPTH = LAYERS.length + ART_LAYERS

const setup = (data: Uint8Array<ArrayBuffer>, size: number): THREE.DataArrayTexture => {
  const t = new THREE.DataArrayTexture(data, size, size, DEPTH)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  t.onUpdate = () => { t.image.data = null } // 72 MB that nobody reads again
  return t
}
/** Neutral gray while the real textures are packed. */
export const blankSurfaces = () => setup(Uint8Array.from({ length: DEPTH * 4 }, (_, i) => (i < LAYERS.length * 4 ? [128, 200, 128, 128][i % 4] : 0)), 1)
export const packedSurfaces = setup

export const surfaceImages = (): Promise<ImageBitmap[]> =>
  Promise.all(LAYERS.flatMap((l) => ['d', 'n', 'r'].map((k) => createImageBitmap(texture(`${l}_${k}`).image as CanvasImageSource))))
export const artImages = (size: number): Promise<ImageBitmap[]> => artSheets(size, ART_LAYERS)
