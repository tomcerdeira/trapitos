import type { Vec2 } from '../core/types'
import { CELL } from './arenas'
import type { Field } from './places'
import type { Pad } from './socket'

/** The same number as in the room server: the way through the air counts half. */
const JUMP_COST = 0.5
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const

/** The walls of an arena, in the axes of the arena. The room server has the same ones. */
export class Grid {
  private readonly columns: number
  private readonly rows: number
  private readonly walls: Uint8Array
  private readonly far = new Map<string, Float32Array>()

  private readonly pads: readonly Pad[]

  constructor({ halfLength, halfWidth, walls, pads }: Pick<Field, 'halfLength' | 'halfWidth' | 'walls' | 'pads'>) {
    this.pads = pads
    this.columns = halfLength * 2 / CELL
    this.rows = halfWidth * 2 / CELL
    const bits = Uint8Array.from(atob(walls), c => c.charCodeAt(0))
    this.walls = Uint8Array.from({ length: this.columns * this.rows }, (_, i) => bits[i >> 3] >> (i & 7) & 1)
  }

  private cellOf({ x, z }: Vec2) {
    return [Math.floor(x / CELL + this.columns / 2), Math.floor(z / CELL + this.rows / 2)] as const
  }

  private indexOf(at: Vec2) { const [column, row] = this.cellOf(at); return row * this.columns + column }

  private isOpen(column: number, row: number) {
    return column >= 0 && row >= 0 && column < this.columns && row < this.rows && !this.walls[row * this.columns + column]
  }

  isFree(at: Vec2) { return this.isOpen(...this.cellOf(at)) }

  isClear(from: Vec2, to: Vec2) {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / CELL)
    for (let i = 1; i < steps; i++) if (!this.isFree({ x: from.x + (to.x - from.x) * i / steps, z: from.z + (to.z - from.z) * i / steps })) return false
    return true
  }

  /** The length of the way from each cell to `goal`. */
  private distances(goal: Vec2) {
    const key = `${goal.x},${goal.z}`, known = this.far.get(key)
    if (known) return known
    const far = new Float32Array(this.columns * this.rows).fill(Infinity)
    const [column, row] = this.cellOf(goal)
    far[row * this.columns + column] = 0
    const links = this.pads.map(({ to, ...pad }) => ({ land: this.indexOf(to), from: this.cellOf(pad), cost: Math.hypot(to.x - pad.x, to.z - pad.z) * JUMP_COST }))
    let edge: (readonly number[])[] = [[column, row]]
    while (edge.length) {
      const next: (readonly number[])[] = []
      for (const [c, r] of edge) for (const { land, from, cost } of links) {
        const length = far[r * this.columns + c] + cost, i = from[1] * this.columns + from[0]
        if (land !== r * this.columns + c || length >= far[i]) continue
        far[i] = length
        next.push(from)
      }
      for (const [c, r] of edge) for (const [dc, dr] of STEPS) {
        const i = (r + dr) * this.columns + c + dc, length = far[r * this.columns + c] + CELL * Math.hypot(dc, dr)
        if (!this.isOpen(c + dc, r + dr) || !this.isOpen(c + dc, r) || !this.isOpen(c, r + dr) || length >= far[i]) continue
        far[i] = length
        next.push([c + dc, r + dr])
      }
      edge = next
    }
    this.far.set(key, far)
    return far
  }

  distance(from: Vec2, goal: Vec2) {
    const [column, row] = this.cellOf(from)
    return this.isOpen(column, row) ? this.distances(goal)[row * this.columns + column] : Infinity
  }

  /** Points of the way to `goal`, one for each `gap` meters, without the corners of the cells. */
  way(from: Vec2, goal: Vec2, gap: number, limit: number): Vec2[] {
    const far = this.distances(goal), cells: Vec2[] = [from]
    let [c, r] = this.cellOf(from)
    for (let i = 0; i < limit * gap / CELL && far[r * this.columns + c] > 0; i++) {
      const jump = this.pads.find(pad => this.indexOf(pad) === r * this.columns + c && far[this.indexOf(pad.to)] < far[r * this.columns + c])
      if (jump) {
        [c, r] = this.cellOf(jump.to)
        cells.push(jump.to)
        continue
      }
      const [dc, dr] = [...STEPS].filter(([a, b]) => this.isOpen(c + a, r + b)).sort(([a, b], [d, e]) => far[(r + b) * this.columns + c + a] - far[(r + e) * this.columns + c + d])[0] ?? [0, 0]
      if (!(far[(r + dr) * this.columns + c + dc] < Infinity)) break
      c += dc
      r += dr
      cells.push({ x: (c + 0.5 - this.columns / 2) * CELL, z: (r + 0.5 - this.rows / 2) * CELL })
    }
    const points: Vec2[] = []
    for (let i = 0; i < cells.length - 1;) {
      let to = i + 1
      while (to + 1 < cells.length && this.isClear(cells[i], cells[to + 1])) to++
      const [a, b] = [cells[i], cells[to]], length = Math.hypot(b.x - a.x, b.z - a.z)
      for (let at = gap / 2; at < length; at += gap) points.push({ x: a.x + (b.x - a.x) * at / length, z: a.z + (b.z - a.z) * at / length })
      i = to
    }
    return points.slice(0, limit)
  }

  /** The walls as a picture of one pixel for each cell. */
  picture(color: string) {
    const canvas = document.createElement('canvas')
    canvas.width = this.columns
    canvas.height = this.rows
    const g = canvas.getContext('2d')!
    g.fillStyle = color
    this.walls.forEach((wall, i) => { if (wall) g.fillRect(i % this.columns, Math.floor(i / this.columns), 1, 1) })
    return canvas
  }
}
