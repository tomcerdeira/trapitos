import * as THREE from 'three'
import type { Box } from '../cars/types'
import type { City } from '../city/city'
import { overlaps, solids, thin, topOf } from './solid'

/** Una toma: todo lo que hace falta para poner la cámara. */
export interface View { pos: THREE.Vector3; look: THREE.Vector3; fov: number; roll: number }
export const newView = (): View => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 55, roll: 0 })

/** Aire mínimo entre la cámara y una pared: más que el plano cercano. */
export const AIR = 0.32

/** Metros libres desde `a` hacia `b`, contra edificios y autos. */
export function freeArm(city: City, a: THREE.Vector3, b: THREE.Vector3, air = AIR): number {
  const l = a.distanceTo(b)
  if (l < 1e-3) return 0
  const reach = Math.hypot(b.x - a.x, b.z - a.z)
  const blocks = city.blocksNear(a.x, a.z, reach + 1).filter((q) => q.kind !== 1)
  const boxes = solids.near(a.x, a.z, reach + 3).filter((q) => !thin(q))
  const n = Math.ceil(l / 0.12)
  for (let i = 1; i <= n; i++) {
    const k = i / n
    const [x, y, z] = [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k]
    const wall = blocks.some((q) => city.toBlock(q, x, z).dist < air)
    if (wall || boxes.some((q) => y < topOf(q) + 0.2 && overlaps(q, x, z, 0.2))) return Math.max(0, ((i - 1) / n) * l)
  }
  return l
}

/** true si desde `a` se ve `b`: ni paredes ni techos de autos en el medio. */
export function sees(city: City, a: THREE.Vector3, b: THREE.Vector3, skip: (q: Box) => boolean, margin = 0, extra: Box[] = []): boolean {
  const l = a.distanceTo(b)
  const blocks = city.blocksNear((a.x + b.x) / 2, (a.z + b.z) / 2, l / 2 + 1).filter((q) => q.kind !== 1)
  const boxes = [...solids.near((a.x + b.x) / 2, (a.z + b.z) / 2, l / 2 + 3).filter((q) => !skip(q)), ...extra]
  const n = Math.ceil(l / 0.25)
  for (let i = 1; i < n; i++) {
    const k = i / n
    const [x, y, z] = [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k]
    if (blocks.some((q) => city.toBlock(q, x, z).dist < 0.05) || boxes.some((q) => y < topOf(q) && overlaps(q, x, z, margin))) return false
  }
  return true
}

/** Resorte crítico sobre un vector: sin rebote y sin depender del cuadro. */
export class Glide {
  readonly x = new THREE.Vector3()
  private v = new THREE.Vector3()
  private tmp = new THREE.Vector3()
  step(goal: THREE.Vector3, rate: number, dt: number) {
    const e = Math.exp(-rate * dt)
    for (const k of ['x', 'y', 'z'] as const) {
      const d = this.x[k] - goal[k]
      const j = (this.v[k] + rate * d) * dt
      this.v[k] = (this.v[k] - rate * j) * e
      this.tmp[k] = goal[k] + (d + j) * e
    }
    return this.x.copy(this.tmp)
  }
  set(p: THREE.Vector3) { this.x.copy(p); this.v.set(0, 0, 0) }
}
