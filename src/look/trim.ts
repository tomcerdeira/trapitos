import * as THREE from 'three'

// Las copias instanciadas no se recortan solas: sin esto cada mapa de sombra y cada reflejo dibuja las de todo el barrio.

const box = new THREE.Frustum()
const both = new THREE.Matrix4()
const p = new Float32Array(24)

/** Cuántas copias, contando desde la primera, alcanzan para cubrir lo que ve `camera`. La malla puede estar corrida, no girada. */
function reach(mesh: THREE.InstancedMesh, camera: THREE.Camera, radius: number): number {
  box.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem)
  const at = mesh.matrixWorld.elements
  box.planes.forEach(({ normal: n, constant }, i) => { p.set([n.x, n.y, n.z, constant + n.x * at[12] + n.y * at[13] + n.z * at[14] + radius], i * 4) })
  const m = mesh.instanceMatrix.array
  each: for (let i = mesh.count - 1; i >= 0; i--) {
    const [x, y, z] = [m[i * 16 + 12], m[i * 16 + 13], m[i * 16 + 14]]
    for (let k = 0; k < 24; k += 4) if (p[k] * x + p[k + 1] * y + p[k + 2] * z + p[k + 3] < 0) continue each
    return i + 1
  }
  return 0
}
/** Cada pase dibuja solo hasta la última copia que ve. Rinde si van de cerca a lejos. `radius`: metros que cubre una copia desde su origen. */
export function trim(mesh: THREE.InstancedMesh, radius: () => number): void {
  let full = 0
  const cut = (camera: THREE.Camera) => { full = mesh.count; mesh.count = reach(mesh, camera, radius()) }
  const back = () => { mesh.count = full }
  mesh.onBeforeShadow = (_r, _o, _c, camera) => cut(camera)
  mesh.onBeforeRender = (_r, _s, camera) => cut(camera)
  mesh.onAfterShadow = mesh.onAfterRender = back
}
