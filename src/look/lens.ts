import * as THREE from 'three'

// Cada cámara que dibuja la escena en un cuadro (vista, reflejo y los tres mapas de sombra) ve su propia capa.
// Lo sembrado en masa arma una lista de copias por cámara: así se recorta sin pedirle a la placa un dibujo por árbol.

export type Lens = 'view' | 'mirror' | 'shadow0' | 'shadow1' | 'shadow2'
export const LENSES: readonly Lens[] = ['view', 'mirror', 'shadow0', 'shadow1', 'shadow2']
export const layerOf = (l: Lens): number => 2 + LENSES.indexOf(l)

interface Herd { gather(lens: Lens, frustum: THREE.Frustum): void }
export const herds = new Set<Herd>()

const box = new THREE.Frustum()
const both = new THREE.Matrix4()
/** Rehace la lista de una cámara. Va con la cámara ya ubicada y antes de dibujar con ella. */
export function gather(lens: Lens, camera: THREE.Camera): void {
  box.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem)
  for (const h of herds) h.gather(lens, box)
}
