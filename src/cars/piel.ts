import * as THREE from 'three'
import type { VehicleModel } from './vehicles'

/** Pieces of the car that a hand can touch. They are cut at load, because the graphics card keeps the only copy of the whole car. */
export interface Piel { front: THREE.BufferGeometry | null; side: THREE.BufferGeometry | null; /** How far the wheel goes out, for a wheel of radius 1. */ rim: number }
type Keep = (normal: THREE.Vector3, at: THREE.Vector3) => boolean

export function cut({ index, attributes: { position, normal } }: THREE.BufferGeometry, keep: Keep): THREE.BufferGeometry | null {
  const [at, n, v] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const [points, normals]: [number[], number[]] = [[], []]
  const count = index?.count ?? position.count
  for (let i = 0; i < count; i += 3) {
    const tri = [0, 1, 2].map((k) => index?.getX(i + k) ?? i + k)
    at.set(0, 0, 0)
    n.set(0, 0, 0)
    for (const k of tri) { at.add(v.fromBufferAttribute(position, k)); n.add(v.fromBufferAttribute(normal, k)) }
    if (!keep(n.normalize(), at.divideScalar(3))) continue
    for (const k of tri) { points.push(position.getX(k), position.getY(k), position.getZ(k)); normals.push(normal.getX(k), normal.getY(k), normal.getZ(k)) }
  }
  if (!points.length) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  return g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
}

function reach(g: THREE.BufferGeometry): number { g.computeBoundingBox(); return g.boundingBox!.max.x }

export const skinOf = ({ body, glass, height, dims, wheel }: VehicleModel): Piel => ({
  front: cut(glass ?? body, (n, p) => n.z > 0.35 && n.y > -0.05 && p.y > Math.min(height * 0.58, 1.3) && p.z > dims.len * 0.12 - 0.42),
  side: cut(body, (n, p) => n.x * Math.sign(p.x) > 0.6 && Math.abs(p.x) > dims.width * 0.36 && p.y > 0.42 && p.y < 1.02),
  rim: wheel ? reach(wheel) : 0,
})
