import type { Box } from '../cars/types'
import type { City } from '../city/city'
import type { Vec2 } from '../core/types'
import { type NearBoxes, overlaps } from './solid'

// Rodeo corto: búsqueda en una grilla fina alrededor del personaje, entre autos, muebles y paredes.

const CELL = 0.4
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.415], [1, -1, 1.415], [-1, 1, 1.415], [-1, -1, 1.415]] as const

function openLine(a: Vec2, b: Vec2, r: number, boxes: readonly Box[]): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2)
  for (let i = 1; i <= n; i++) if (boxes.some((q) => overlaps(q, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, r))) return false
  return true
}

/** Puntos hasta `to`, o hasta lo más cerca que se pueda llegar dentro de `reach` metros. */
export function detour(city: City, from: Vec2, to: Vec2, r: number, reach: number, near: NearBoxes): Vec2[] {
  const boxes = near(from.x, from.z, reach + 1)
  const blocks = city.blocksNear(from.x, from.z, reach + 1).filter((b) => b.kind !== 1)
  const walled = (x: number, z: number) => blocks.some((b) => Math.hypot(b.cx - x, b.cz - z) < b.radius + r && city.toBlock(b, x, z).dist < r)
  const clear = (a: Vec2, b: Vec2) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.8)
    for (let i = 1; i <= n; i++) if (walled(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false
    return openLine(a, b, r, boxes)
  }
  if (Math.hypot(to.x - from.x, to.z - from.z) < reach && clear(from, to)) return [to]
  const half = Math.floor(reach / CELL)
  const side = half * 2 + 1
  const cost = new Float32Array(side * side).fill(Infinity)
  const back = new Int32Array(side * side).fill(-1)
  const state = new Int8Array(side * side)
  const at = (k: number): Vec2 => ({ x: from.x + ((k % side) - half) * CELL, z: from.z + (Math.floor(k / side) - half) * CELL })
  const guess = (k: number) => { const p = at(k); return Math.hypot(p.x - to.x, p.z - to.z) }
  // 0 sin mirar, 1 libre, 2 tapada, 3 visitada.
  for (const b of boxes) paint(b, r, (x, z) => { const [i, j] = [Math.round((x - from.x) / CELL) + half, Math.round((z - from.z) / CELL) + half]; return i < 0 || j < 0 || i >= side || j >= side ? -1 : j * side + i }, at, state)
  const free = (k: number) => {
    if (!state[k]) { const p = at(k); state[k] = walled(p.x, p.z) ? 2 : 1 }
    return state[k] === 1
  }
  // Una meta tapada no se alcanza nunca: alcanza con llegar al borde.
  const covered = walled(to.x, to.z) || boxes.some((b) => overlaps(b, to.x, to.z, r))
  const heap = new Heap()
  const start = half * side + half
  cost[start] = 0
  heap.push(start, guess(start))
  let [best, least] = [start, guess(start)]
  for (let k = heap.pop(); k >= 0; k = heap.pop()) {
    if (state[k] === 3) continue
    state[k] = 3
    const h = guess(k)
    if (h < least) { least = h; best = k }
    if (h < (covered ? 1.2 : CELL)) break
    const [i, j] = [k % side, Math.floor(k / side)]
    for (const [di, dj, l] of STEPS) {
      const [u, v] = [i + di, j + dj]
      if (u < 0 || v < 0 || u >= side || v >= side) continue
      const q = v * side + u
      const g = cost[k] + l * CELL
      if (g >= cost[q] || !free(q)) continue
      cost[q] = g
      back[q] = k
      heap.push(q, g + guess(q))
    }
  }
  const list: Vec2[] = []
  for (let k = best; k !== start && k >= 0; k = back[k]) list.unshift(at(k))
  const rough = (a: Vec2, b: Vec2) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / CELL)
    for (let i = 1; i < n; i++) if (state[(Math.round((a.z + ((b.z - a.z) * i) / n - from.z) / CELL) + half) * side + Math.round((a.x + ((b.x - a.x) * i) / n - from.x) / CELL) + half] === 2) return false
    return true
  }
  return tighten(from, list, (a, b) => rough(a, b) && clear(a, b))
}

/** Marca las celdas que tapa una caja. */
function paint(b: Box, r: number, cell: (x: number, z: number) => number, at: (k: number) => Vec2, state: Int8Array) {
  const reach = Math.hypot(b.halfLen, b.halfWidth) + r * 1.5
  for (let x = b.x - reach; x <= b.x + reach; x += CELL) for (let z = b.z - reach; z <= b.z + reach; z += CELL) {
    const k = cell(x, z)
    if (k < 0 || state[k]) continue
    const p = at(k)
    if (overlaps(b, p.x, p.z, r)) state[k] = 2
  }
}

/** Saca los puntos que se pueden saltear en línea recta. */
function tighten(from: Vec2, list: Vec2[], clear: (a: Vec2, b: Vec2) => boolean): Vec2[] {
  const out: Vec2[] = []
  let here = from
  for (let i = 0; i < list.length;) {
    let j = list.length - 1
    while (j > i && !clear(here, list[j])) j = j - i > 8 ? j - 4 : j - 1
    out.push((here = list[j]))
    i = j + 1
  }
  return out
}

export class Heap {
  private id: number[] = []
  private f: number[] = []
  push(id: number, f: number) {
    let i = this.id.length
    for (let p = (i - 1) >> 1; i > 0 && this.f[p] > f; i = p, p = (i - 1) >> 1) { this.id[i] = this.id[p]; this.f[i] = this.f[p] }
    this.id[i] = id
    this.f[i] = f
  }
  /** El de menor costo, o -1. */
  pop(): number {
    if (!this.id.length) return -1
    const top = this.id[0]
    const [id, f] = [this.id.pop()!, this.f.pop()!]
    const n = this.id.length
    if (!n) return top
    let i = 0
    for (let c = 1; c < n; c = i * 2 + 1) {
      if (c + 1 < n && this.f[c + 1] < this.f[c]) c++
      if (this.f[c] >= f) break
      this.id[i] = this.id[c]
      this.f[i] = this.f[c]
      i = c
    }
    this.id[i] = id
    this.f[i] = f
    return top
  }
}
