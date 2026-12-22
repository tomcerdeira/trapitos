import * as THREE from 'three'

// Each camera that draws the scene in a frame (view, reflection and the three shadow maps) sees its own layer.
// Mass-planted things build a list of copies per camera: this culls without asking the GPU for one draw per tree.

export type Lens = 'view' | 'mirror' | 'shadow0' | 'shadow1' | 'shadow2'
export const LENSES: readonly Lens[] = ['view', 'mirror', 'shadow0', 'shadow1', 'shadow2']
export const layerOf = (l: Lens): number => 2 + LENSES.indexOf(l)

interface Herd { gather(lens: Lens, frustum: THREE.Frustum): void }
export const herds = new Set<Herd>()

const box = new THREE.Frustum()
const both = new THREE.Matrix4()
/** Rebuilds a camera's list. Called with the camera already placed and before drawing with it. */
export function gather(lens: Lens, camera: THREE.Camera): void {
  box.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem)
  for (const h of herds) h.gather(lens, box)
}
