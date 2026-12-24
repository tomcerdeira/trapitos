import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Grid = (i: number, j: number) => { at: THREE.Vector3; uv: readonly [number, number]; color?: THREE.Color }
const WHITE = new THREE.Color('white')

/** Surface of `cols` by `rows` cells. A closed one meets itself, so its first and last columns share normals. */
export function sheet(cols: number, rows: number, point: Grid, closed = false): THREE.BufferGeometry {
  const at: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const p = point(i, j)
    at.push(...p.at.toArray())
    uv.push(...p.uv)
    color.push(...(p.color ?? WHITE).toArray())
  }
  const n = cols + 1
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * n + i; index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  if (closed) for (let j = 0; j <= rows; j++) {
    const v = [0, cols].map((i) => new THREE.Vector3().fromBufferAttribute(g.attributes.normal, j * n + i)).reduce((a, b) => a.add(b)).normalize()
    for (const i of [0, cols]) g.attributes.normal.setXYZ(j * n + i, v.x, v.y, v.z)
  }
  return g
}
export function tinted(g: THREE.BufferGeometry, color: string, uv?: readonly [number, number]): THREE.BufferGeometry {
  const c = new THREE.Color(color), n = g.attributes.position.count
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => c.toArray()).flat(), 3))
  if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => uv).flat(), 2))
  return g
}
const KEPT = ['position', 'normal', 'uv', 'color']
/** One geometry from many, whether or not they came with an index. */
export function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  for (const g of parts) {
    for (const k of Object.keys(g.attributes)) if (!KEPT.includes(k)) g.deleteAttribute(k)
    if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
  }
  return mergeGeometries(parts)
}
export const mesh = (parts: THREE.BufferGeometry[], m: THREE.Material) => { const o = new THREE.Mesh(merged(parts), m); o.castShadow = true; return o }
