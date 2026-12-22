import * as THREE from 'three'

// Instanced copies are not culled on their own: without this each shadow map and each reflection draws those of the whole barrio.

const box = new THREE.Frustum()
const both = new THREE.Matrix4()
const p = new Float32Array(24)

/** How many copies, counting from the first, are enough to cover what `camera` sees. The mesh may be offset, not rotated. */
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
/** Each pass draws only up to the last copy it sees. Pays off if they go near to far. `radius`: meters a copy covers from its origin. */
export function trim(mesh: THREE.InstancedMesh, radius: () => number): void {
  let full = 0
  const cut = (camera: THREE.Camera) => { full = mesh.count; mesh.count = reach(mesh, camera, radius()) }
  const back = () => { mesh.count = full }
  mesh.onBeforeShadow = (_r, _o, _c, camera) => cut(camera)
  mesh.onBeforeRender = (_r, _s, camera) => cut(camera)
  mesh.onAfterShadow = mesh.onAfterRender = back
}
