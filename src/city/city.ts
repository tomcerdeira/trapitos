import type { Vec2 } from '../core/types'
import { insideKerb, narrowest } from './streets/kerb'
import { CIUDAD } from './terrain/costa'

// The real city in meters. x = east, z = south. No three.

type BlockKind = 0 | 1 | 2
export interface Block {
  id: number
  kind: BlockKind
  cx: number
  cz: number
  radius: number
  /** Front line: x, z relative to the center. The outside of each side i→i+1 is (dz, -dx). */
  pts: Float32Array
  apron: number
  readonly walk: number
}
/** The outside is at (dz, -dx), as in a block. */
export type Wall = Pick<Block, 'cx' | 'cz' | 'radius' | 'pts'>
export interface RoadNode { id: number; x: number; z: number; edges: number[] }
export interface Edge {
  id: number
  a: number
  b: number
  width: number
  road: number
  street: number
  length: number
  dx: number
  dz: number
  oneWay: boolean
  /** Meters the road axis shifts to the right of line a→b, to sit between the two walls. */
  shift: number
}

const ORIGIN = [-58.434, -34.615]
const M = 111_320
const KX = Math.cos((34.61 * Math.PI) / 180) * M
export const toMeters = (lon: number, lat: number): Vec2 => ({ x: (lon - ORIGIN[0]) * KX, z: -(lat - ORIGIN[1]) * M })

const CELL = 120
const KERB_REACH = 17
const WALL_REACH = 40
const SHORE_REACH = 4
const WALK_LEAST = 1.5
const ROAD_LEAST = 3
const cellKey = (i: number, j: number) => i * 4096 + j + 8_388_608

export const walkFor = (width: number): number => Math.min(6, Math.max(1.8, width * 0.2))

export class City {
  readonly blocks: Block[] = []
  readonly nodes: RoadNode[] = []
  readonly edges: Edge[] = []
  private blockGrid = new Map<number, number[]>()
  private edgeGrid = new Map<number, number[]>()
  private opened = new Set<number>()
  private shapes: Wall[] = []
  private shapeGrid = new Map<number, number[]>()
  private land = { cx: 0, cz: 0, pts: Float32Array.from(CIUDAD) }
  private shoreGrid = new Map<number, number[]>()

  constructor(a: Int16Array) {
    let i = 3
    for (let id = 0; id < a[0]; id++) {
      const n = a[i]
      const pts = Float32Array.from({ length: n * 2 }, (_, k) => a[i + 4 + k] / 10)
      let radius = 0
      for (let k = 0; k < n; k++) radius = Math.max(radius, Math.hypot(pts[k * 2], pts[k * 2 + 1]))
      const city = this
      this.blocks.push({ id, kind: a[i + 1] as BlockKind, cx: a[i + 2], cz: a[i + 3], radius, pts, apron: 3.2, get walk() { return narrowest(city, this) } })
      i += 4 + n * 2
    }
    for (let id = 0; id < a[1]; id++, i += 4) this.nodes.push({ id, x: a[i] + a[i + 1] / 100, z: a[i + 2] + a[i + 3] / 100, edges: [] })
    for (let id = 0; id < a[2]; id++, i += 4) {
      const [p, q] = [this.nodes[a[i]], this.nodes[a[i + 1]]]
      const length = Math.hypot(q.x - p.x, q.z - p.z)
      const width = a[i + 2] / 10
      this.edges.push({ id, a: p.id, b: q.id, width, road: width - walkFor(width) * 2, street: a[i + 3], length, dx: (q.x - p.x) / length, dz: (q.z - p.z) / length, oneWay: width < 24, shift: 0 })
      p.edges.push(id)
      q.edges.push(id)
    }
    for (const b of this.blocks) this.cover(b.cx - b.radius, b.cz - b.radius, b.cx + b.radius, b.cz + b.radius, this.blockGrid, b.id)
    for (const e of this.edges) {
      const [p, q] = [this.nodes[e.a], this.nodes[e.b]]
      this.cover(Math.min(p.x, q.x) - e.width, Math.min(p.z, q.z) - e.width, Math.max(p.x, q.x) + e.width, Math.max(p.z, q.z) + e.width, this.edgeGrid, e.id)
    }
    for (let i = 0, j = CIUDAD.length - 2; i < CIUDAD.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [CIUDAD[j], CIUDAD[j + 1], CIUDAD[i], CIUDAD[i + 1]]
      this.cover(Math.min(ax, bx) - SHORE_REACH, Math.min(az, bz) - SHORE_REACH, Math.max(ax, bx) + SHORE_REACH, Math.max(az, bz) + SHORE_REACH, this.shoreGrid, i)
    }
    for (const e of this.edges) this.fit(e)
    for (const b of this.blocks) {
      const widths = this.edgesNear(b.cx, b.cz, b.radius + 12).map((e) => e.width).sort((x, y) => x - y)
      if (widths.length) b.apron = Math.min(4, walkFor(widths[widths.length >> 1]))
    }
  }

  private walls(e: Edge): [number, number] {
    const p = this.nodes[e.a]
    const [mx, mz] = [p.x + (e.dx * e.length) / 2, p.z + (e.dz * e.length) / 2]
    const from = Math.min(15, e.length * 0.3)
    const out: [number, number] = [WALL_REACH, WALL_REACH]
    for (const id of this.gather(mx, mz, e.length / 2, this.blockGrid)) {
      const b = this.blocks[id]
      if (Math.hypot(b.cx - mx, b.cz - mz) > b.radius + e.length / 2 + WALL_REACH) continue
      const n = b.pts.length / 2
      const local = (i: number) => { const [x, z] = [b.cx + b.pts[i * 2] - p.x, b.cz + b.pts[i * 2 + 1] - p.z]; return { t: x * e.dx + z * e.dz, side: -x * e.dz + z * e.dx } }
      let q = local(n - 1)
      for (let i = 0; i < n; i++) {
        const r = local(i)
        const [lo, hi] = [Math.max(from, Math.min(q.t, r.t)), Math.min(e.length - from, Math.max(q.t, r.t))]
        if (hi > lo) for (const t of [lo, hi]) {
          const side = q.side + ((r.side - q.side) * (t - q.t)) / (r.t - q.t)
          const k = side > 0 ? 1 : 0
          out[k] = Math.min(out[k], Math.abs(side))
        }
        q = r
      }
    }
    return out
  }
  private fit(e: Edge) {
    const [left, right] = this.walls(e)
    const need = e.road / 2 + WALK_LEAST
    if (Math.min(left, right) >= need) return
    e.shift = left < right ? Math.min(need - left, (right - left) / 2) : -Math.min(need - right, (left - right) / 2)
    e.road = Math.max(ROAD_LEAST, Math.min(e.road, 2 * (Math.min(left + e.shift, right - e.shift) - WALK_LEAST)))
  }

  private cover(x0: number, z0: number, x1: number, z1: number, grid: Map<number, number[]>, id: number) {
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = cellKey(i, j)
      const l = grid.get(k)
      if (l) l.push(id)
      else grid.set(k, [id])
    }
  }
  private gather(x: number, z: number, r: number, grid: Map<number, number[]>) {
    const ids = new Set<number>()
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const id of grid.get(cellKey(i, j)) ?? []) ids.add(id)
    return ids
  }

  blocksNear(x: number, z: number, r: number): Block[] {
    const d = (b: Block) => Math.hypot(b.cx - x, b.cz - z) - b.radius
    return [...this.gather(x, z, r, this.blockGrid)].map((id) => this.blocks[id]).filter((b) => d(b) < r).sort((p, q) => d(p) - d(q))
  }
  wallsNear(x: number, z: number, r: number): Wall[] {
    const shapes = [...this.gather(x, z, r, this.shapeGrid)].map((id) => this.shapes[id]).filter((b) => Math.hypot(b.cx - x, b.cz - z) - b.radius < r)
    return [...this.blocksNear(x, z, r).filter((b) => b.kind !== 1 && !this.opened.has(b.id)), ...shapes]
  }
  addWalls(list: readonly Wall[]) {
    for (const b of list) this.cover(b.cx - b.radius, b.cz - b.radius, b.cx + b.radius, b.cz + b.radius, this.shapeGrid, this.shapes.push(b) - 1)
  }
  open(b: Block) { this.opened.add(b.id) }
  edgesNear(x: number, z: number, r: number): Edge[] {
    return [...this.gather(x, z, r, this.edgeGrid)].map((id) => this.edges[id]).filter((e) => this.onEdge(e, x, z).dist < r)
  }
  onEdge(e: Edge, x: number, z: number): { t: number; side: number; dist: number } {
    const p = this.nodes[e.a]
    const [px, pz] = [x - p.x + e.dz * e.shift, z - p.z - e.dx * e.shift]
    const t = Math.min(e.length, Math.max(0, px * e.dx + pz * e.dz))
    const [ox, oz] = [px - e.dx * t, pz - e.dz * t]
    return { t, side: -ox * e.dz + oz * e.dx, dist: Math.hypot(ox, oz) }
  }
  pointOn(e: Edge, t: number, side = 0): Vec2 {
    const p = this.nodes[e.a]
    const off = side + e.shift
    return { x: p.x + e.dx * t - e.dz * off, z: p.z + e.dz * t + e.dx * off }
  }
  nearestEdge(x: number, z: number, r = 120): Edge | null {
    let best: Edge | null = null
    let d = r
    for (const e of this.edgesNear(x, z, r)) { const q = this.onEdge(e, x, z).dist; if (q < d) { d = q; best = e } }
    return best
  }
  toBlock(b: Pick<Block, 'cx' | 'cz' | 'pts'>, x: number, z: number): { dist: number; nx: number; nz: number } {
    const [px, pz] = [x - b.cx, z - b.cz]
    const p = b.pts
    const n = p.length / 2
    let [near, best, nx, nz, inside] = [Infinity, Infinity, 0, 1, false]
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, az, bx, bz] = [p[j * 2], p[j * 2 + 1], p[i * 2], p[i * 2 + 1]]
      const [ex, ez] = [bx - ax, bz - az]
      const u = Math.min(1, Math.max(0, ((px - ax) * ex + (pz - az) * ez) / (ex * ex + ez * ez || 1)))
      const [dx, dz] = [px - ax - ex * u, pz - az - ez * u]
      const square = dx * dx + dz * dz
      if (square < near) { near = square; best = Math.sqrt(square); const l = best || 1; nx = dx / l; nz = dz / l; if (best < 1e-4) { const m = Math.hypot(ex, ez) || 1; nx = ez / m; nz = -ex / m } }
      if (az > pz !== bz > pz && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside
    }
    return inside ? { dist: -best, nx: -nx, nz: -nz } : { dist: best, nx, nz }
  }
  /** Pushes a circle out of the buildings. Mutates and returns `p`; `hit` says whether it touched a wall. */
  collide(p: Vec2, r: number): { hit: boolean; nx: number; nz: number } {
    let res = { hit: false, nx: 0, nz: 0 }
    for (const b of this.wallsNear(p.x, p.z, r + 1)) {
      const q = this.toBlock(b, p.x, p.z)
      if (q.dist >= r) continue
      p.x += q.nx * (r - q.dist)
      p.z += q.nz * (r - q.dist)
      res = { hit: true, nx: q.nx, nz: q.nz }
    }
    return res
  }
  /** The camera does not use this: it can float over the river. */
  shore(p: Vec2, r: number): { hit: boolean; nx: number; nz: number } {
    const far = { hit: false, nx: 0, nz: 0 }
    const sides = this.shoreGrid.get(cellKey(Math.floor(p.x / CELL), Math.floor(p.z / CELL)))
    if (!sides?.some((i) => this.sideDistance(i, p) < SHORE_REACH)) return far
    const q = this.toBlock(this.land, p.x, p.z)
    const over = q.dist + r
    if (over <= 0) return far
    p.x -= q.nx * over
    p.z -= q.nz * over
    return { hit: true, nx: -q.nx, nz: -q.nz }
  }
  private sideDistance(i: number, p: Vec2): number {
    const j = (i || CIUDAD.length) - 2
    const [ex, ez] = [CIUDAD[i] - CIUDAD[j], CIUDAD[i + 1] - CIUDAD[j + 1]]
    const [px, pz] = [p.x - CIUDAD[j], p.z - CIUDAD[j + 1]]
    const u = Math.min(1, Math.max(0, (px * ex + pz * ez) / (ex * ex + ez * ez || 1)))
    return Math.hypot(px - ex * u, pz - ez * u)
  }
  /** A place with a floor of its own, like a football pitch. */
  floor: { y: number; holds(p: Vec2): boolean } | null = null
  groundAt(x: number, z: number): number {
    if (this.floor?.holds({ x, z })) return this.floor.y
    for (const b of this.blocksNear(x, z, KERB_REACH)) if (insideKerb(this, b, x, z)) return 0.15
    return 0
  }
}
